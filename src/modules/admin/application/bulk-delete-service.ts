import { logAudit } from "@/lib/audit/logger";
import {
  isFixedSubjectCode,
  isFixedSubjectId,
  resolveFixedSubject,
} from "@/lib/constants/subjects";
import { getTableStore } from "@/lib/db";
import { blueprintsRepo, curriculumRepo } from "@/lib/db/curriculum-repositories";
import { examsRepo } from "@/lib/db/exam-repositories";
import { approvalsRepo, questionsRepo } from "@/lib/db/question-repositories";
import { auditRepo, classesRepo, subjectsRepo } from "@/lib/db/repositories";
import { assertActiveActor, AuthorizationError } from "@/lib/rbac/authorization";
import { nowIso, safeJsonParse } from "@/lib/utils";
import type { ActorContext, QuestionStatus } from "@/types/domain";

export type BulkDeleteEntityType =
  | "LEGACY_SUBJECTS"
  | "CLASSES"
  | "QUESTIONS"
  | "EXAMS";
export type BulkDeleteMode = "SOFT" | "HARD";

export const BULK_DELETE_CONFIRM_PHRASE = "XOA DU LIEU HANG LOAT";
export const HARD_DELETE_CONFIRM_PHRASE = "XOA VINH VIEN DU LIEU";

/**
 * Hard backend guard: ONLY active SUPER_ADMIN may access or execute bulk delete operations.
 */
export function assertSuperAdmin(actor: ActorContext | null): ActorContext {
  const active = assertActiveActor(actor);
  if (!active.roles.includes("SUPER_ADMIN")) {
    throw new AuthorizationError(
      "Chỉ tài khoản Quản trị tối cao (Super Admin) mới được phép truy cập và thực hiện thao tác xóa dữ liệu hàng loạt.",
      403,
      "SUPER_ADMIN_ONLY"
    );
  }
  return active;
}

export interface BulkDeletePreviewItem {
  id: string;
  code: string;
  label: string;
  status: string;
  canDelete: boolean;
  blockedReason?: string;
  warnings: string[];
  dependencies: {
    questions: number;
    topics: number;
    lessons: number;
    exams: number;
    approvals: number;
  };
}

export interface BulkDeletePreviewResult {
  entityType: BulkDeleteEntityType;
  mode: BulkDeleteMode;
  totalRequested: number;
  deletableCount: number;
  blockedCount: number;
  items: BulkDeletePreviewItem[];
  globalWarnings: string[];
}

export interface BulkDeleteExecutionResult {
  entityType: BulkDeleteEntityType;
  mode: BulkDeleteMode;
  totalProcessed: number;
  succeededCount: number;
  failedCount: number;
  succeededIds: string[];
  failedItems: Array<{ id: string; label: string; reason: string }>;
  executedAt: string;
}

export interface BulkDeleteWorkspaceData {
  legacySubjects: Array<{
    id: string;
    code: string;
    name: string;
    status: string;
    questionCount: number;
    topicCount: number;
    lessonCount: number;
    examCount: number;
  }>;
  classes: Array<{
    id: string;
    code: string;
    name: string;
    department_id: string;
    department_name: string;
    status: string;
    questionCount: number;
    lessonCount: number;
    examCount: number;
    blueprintCount: number;
  }>;
  questions: Array<{
    id: string;
    code: string;
    stem_preview: string;
    department_id: string;
    department_name: string;
    class_id: string;
    class_name: string;
    subject_id: string;
    subject_name: string;
    topic_id: string;
    topic_name: string;
    status: QuestionStatus;
    usedInExamCount: number;
    approvalCount: number;
  }>;
  exams: Array<{
    id: string;
    code: string;
    title: string;
    department_id: string;
    department_name: string;
    class_id: string;
    class_name: string;
    subject_id: string;
    subject_name: string;
    status: string;
    variantCount: number;
    questionCount: number;
    exportCount: number;
  }>;
  departments: Array<{ id: string; code: string; name: string }>;
  subjects: Array<{ id: string; code: string; name: string }>;
  topics: Array<{ id: string; code: string; name: string; subject_id: string }>;
  history: Array<{
    id: string;
    user_email: string;
    action: string;
    entity_type: string;
    created_at: string;
    summary: Record<string, unknown>;
  }>;
}

export class BulkDeleteService {
  async loadWorkspace(actor: ActorContext | null): Promise<BulkDeleteWorkspaceData> {
    assertSuperAdmin(actor);

    const [
      allSubjects,
      allClasses,
      allLessons,
      allTopics,
      bank,
      allExams,
      allExamVersions,
      allExamQuestions,
      allExamExports,
      allBlueprints,
      allLogs,
    ] = await Promise.all([
      subjectsRepo.list(),
      classesRepo.list(),
      curriculumRepo.listLessons(),
      curriculumRepo.listTopics(),
      questionsRepo.loadBankSnapshot(),
      examsRepo.listExams(),
      getTableStore().getAll("ExamVersions"),
      getTableStore().getAll("ExamQuestions"),
      getTableStore().getAll("ExamExports"),
      blueprintsRepo.listBlueprints(),
      auditRepo.listRecent(200),
    ]);

    const classMap = new Map(allClasses.map((c) => [c.id, c]));
    const subjectMap = new Map(allSubjects.map((s) => [s.id, s]));
    const topicMap = new Map(allTopics.map((t) => [t.id, t]));
    const versionMap = new Map(bank.versions.map((v) => [v.id, v]));

    const examUsageByQuestion = new Map<string, number>();
    for (const eq of allExamQuestions) {
      const qid = eq.source_question_id ?? "";
      if (qid) examUsageByQuestion.set(qid, (examUsageByQuestion.get(qid) ?? 0) + 1);
    }

    const approvalCountByQuestion = new Map<string, number>();
    for (const ap of bank.approvals) {
      approvalCountByQuestion.set(
        ap.question_id,
        (approvalCountByQuestion.get(ap.question_id) ?? 0) + 1
      );
    }

    // Legacy subjects = all subjects EXCEPT the 2 protected fixed subjects
    const legacySubjects = allSubjects
      .filter((s) => !isFixedSubjectId(s.id) && !isFixedSubjectCode(s.code))
      .map((s) => ({
        id: s.id,
        code: s.code,
        name: s.name,
        status: s.status,
        questionCount: bank.questions.filter((q) => q.subject_id === s.id).length,
        topicCount: allTopics.filter((t) => t.subject_id === s.id).length,
        lessonCount: allLessons.filter((l) => l.subject_id === s.id).length,
        examCount: allExams.filter((e) => e.subject_id === s.id).length,
      }));

    // Only CLASS nodes (never parent SECTOR / Ngành nodes)
    const classes = allClasses
      .filter((c) => c.node_type === "CLASS")
      .map((c) => {
        const dept = c.parent_id ? classMap.get(c.parent_id) : undefined;
        return {
          id: c.id,
          code: c.code,
          name: c.name,
          department_id: dept?.id ?? c.parent_id ?? "",
          department_name: dept?.name ?? "(Chưa gắn ngành)",
          status: c.status,
          questionCount: bank.questions.filter((q) => q.class_id === c.id).length,
          lessonCount: allLessons.filter((l) => l.class_id === c.id).length,
          examCount: allExams.filter((e) => e.class_id === c.id).length,
          blueprintCount: allBlueprints.filter((b) => b.class_id === c.id).length,
        };
      });

    const questions = bank.questions.map((q) => {
      const cls = classMap.get(q.class_id);
      const dept = cls?.parent_id ? classMap.get(cls.parent_id) : undefined;
      const ver = versionMap.get(q.current_version_id);
      const subName =
        subjectMap.get(q.subject_id)?.name ??
        resolveFixedSubject(q.subject_id)?.name ??
        q.subject_id;
      return {
        id: q.id,
        code: q.code,
        stem_preview: (ver?.stem_html ?? "").slice(0, 140),
        department_id: dept?.id ?? cls?.parent_id ?? "",
        department_name: dept?.name ?? "",
        class_id: q.class_id,
        class_name: cls?.name ?? q.class_id,
        subject_id: q.subject_id,
        subject_name: subName,
        topic_id: q.topic_id,
        topic_name: q.topic_id ? (topicMap.get(q.topic_id)?.name ?? "") : "",
        status: q.status,
        usedInExamCount: examUsageByQuestion.get(q.id) ?? 0,
        approvalCount: approvalCountByQuestion.get(q.id) ?? 0,
      };
    });

    const exams = allExams.map((ex) => {
      const cls = classMap.get(ex.class_id);
      const dept = cls?.parent_id ? classMap.get(cls.parent_id) : undefined;
      const subName =
        subjectMap.get(ex.subject_id)?.name ??
        resolveFixedSubject(ex.subject_id)?.name ??
        ex.subject_id;
      const vers = allExamVersions.filter((v) => v.exam_id === ex.id);
      const firstVerId = vers[0]?.id ?? "";
      const qCount = firstVerId
        ? allExamQuestions.filter((eq) => eq.exam_version_id === firstVerId).length
        : 0;
      const exportCount = allExamExports.filter(
        (exp) => exp.exam_id === ex.id
      ).length;
      return {
        id: ex.id,
        code: ex.code,
        title: ex.title,
        department_id: dept?.id ?? cls?.parent_id ?? "",
        department_name: dept?.name ?? "",
        class_id: ex.class_id,
        class_name: cls?.name ?? ex.class_id,
        subject_id: ex.subject_id,
        subject_name: subName,
        status: ex.status,
        variantCount: vers.length,
        questionCount: qCount,
        exportCount,
      };
    });

    const departments = allClasses
      .filter((c) => c.node_type === "SECTOR")
      .map((d) => ({ id: d.id, code: d.code, name: d.name }));

    const subjects = allSubjects.map((s) => ({
      id: s.id,
      code: s.code,
      name: s.name,
    }));

    const topics = allTopics.map((t) => ({
      id: t.id,
      code: t.code,
      name: t.name,
      subject_id: t.subject_id,
    }));

    const history = allLogs
      .filter(
        (l) =>
          l.action.startsWith("BULK_DELETE_") || l.action.startsWith("BULK_RESTORE_")
      )
      .map((l) => ({
        id: l.id,
        user_email: l.user_email,
        action: l.action,
        entity_type: l.entity_type,
        created_at: l.created_at,
        summary: safeJsonParse<Record<string, unknown>>(l.changes_json, {}),
      }));

    return {
      legacySubjects,
      classes,
      questions,
      exams,
      departments,
      subjects,
      topics,
      history,
    };
  }

  async preview(
    actor: ActorContext | null,
    input: {
      entityType: BulkDeleteEntityType;
      ids: string[];
      mode: BulkDeleteMode;
    }
  ): Promise<BulkDeletePreviewResult> {
    assertSuperAdmin(actor);
    const uniqueIds = Array.from(new Set(input.ids.map((x) => x.trim()).filter(Boolean)));
    if (uniqueIds.length === 0) {
      throw new Error("Vui lòng chọn ít nhất một bản ghi để xem trước.");
    }

    const [
      allSubjects,
      allClasses,
      allLessons,
      allTopics,
      bank,
      allExams,
      allExamQuestions,
    ] = await Promise.all([
      subjectsRepo.list(),
      classesRepo.list(),
      curriculumRepo.listLessons(),
      curriculumRepo.listTopics(),
      questionsRepo.loadBankSnapshot(),
      examsRepo.listExams(),
      getTableStore().getAll("ExamQuestions"),
    ]);

    const items: BulkDeletePreviewItem[] = [];
    const globalWarnings: string[] = [];

    if (input.entityType === "LEGACY_SUBJECTS") {
      const subjectMap = new Map(allSubjects.map((s) => [s.id, s]));
      for (const id of uniqueIds) {
        const sub = subjectMap.get(id);
        if (!sub) {
          items.push({
            id,
            code: id,
            label: "(Không tồn tại)",
            status: "UNKNOWN",
            canDelete: false,
            blockedReason: "Không tìm thấy môn học trong hệ thống.",
            warnings: [],
            dependencies: { questions: 0, topics: 0, lessons: 0, exams: 0, approvals: 0 },
          });
          continue;
        }
        if (isFixedSubjectId(sub.id) || isFixedSubjectCode(sub.code)) {
          items.push({
            id: sub.id,
            code: sub.code,
            label: sub.name,
            status: sub.status,
            canDelete: false,
            blockedReason:
              "Không được phép xóa 2 môn học mặc định hệ thống (Giáo lý & Kinh Thánh).",
            warnings: [],
            dependencies: { questions: 0, topics: 0, lessons: 0, exams: 0, approvals: 0 },
          });
          continue;
        }

        const qCount = bank.questions.filter((q) => q.subject_id === sub.id).length;
        const tCount = allTopics.filter((t) => t.subject_id === sub.id).length;
        const lCount = allLessons.filter((l) => l.subject_id === sub.id).length;
        const eCount = allExams.filter((e) => e.subject_id === sub.id).length;
        const hasDeps = qCount + tCount + lCount + eCount > 0;
        const warnings: string[] = [];
        if (hasDeps) {
          warnings.push(
            `Đang có liên kết: ${qCount} câu hỏi, ${tCount} chủ đề, ${lCount} bài học, ${eCount} đề thi.`
          );
        }

        const blockedHard = input.mode === "HARD" && hasDeps;
        items.push({
          id: sub.id,
          code: sub.code,
          label: sub.name,
          status: sub.status,
          canDelete: !blockedHard,
          blockedReason: blockedHard
            ? "Không thể xóa vĩnh viễn môn học đang có câu hỏi/chủ đề/bài học/đề thi liên kết. Hãy chọn Xóa mềm hoặc chuyển dữ liệu trước."
            : undefined,
          warnings,
          dependencies: {
            questions: qCount,
            topics: tCount,
            lessons: lCount,
            exams: eCount,
            approvals: 0,
          },
        });
      }
      globalWarnings.push(
        "Hai môn mặc định Giáo lý (GIAO_LY) và Kinh Thánh (KINH_THANH) luôn được hệ thống bảo vệ, không thể xóa."
      );
    } else if (input.entityType === "CLASSES") {
      const classMap = new Map(allClasses.map((c) => [c.id, c]));
      for (const id of uniqueIds) {
        const cls = classMap.get(id);
        if (!cls) {
          items.push({
            id,
            code: id,
            label: "(Không tồn tại)",
            status: "UNKNOWN",
            canDelete: false,
            blockedReason: "Không tìm thấy lớp học.",
            warnings: [],
            dependencies: { questions: 0, topics: 0, lessons: 0, exams: 0, approvals: 0 },
          });
          continue;
        }
        if (cls.node_type !== "CLASS") {
          items.push({
            id: cls.id,
            code: cls.code,
            label: cls.name,
            status: cls.status,
            canDelete: false,
            blockedReason:
              "Không được xóa Ngành cha bằng chức năng xóa hàng loạt Lớp học.",
            warnings: [],
            dependencies: { questions: 0, topics: 0, lessons: 0, exams: 0, approvals: 0 },
          });
          continue;
        }

        const qCount = bank.questions.filter((q) => q.class_id === cls.id).length;
        const lCount = allLessons.filter((l) => l.class_id === cls.id).length;
        const eCount = allExams.filter((e) => e.class_id === cls.id).length;
        const hasDeps = qCount + lCount + eCount > 0;
        const warnings: string[] = [];
        if (hasDeps) {
          warnings.push(
            `Lớp có ${qCount} câu hỏi, ${lCount} bài học, ${eCount} đề thi liên kết.`
          );
        }

        const blockedHard = input.mode === "HARD" && hasDeps;
        items.push({
          id: cls.id,
          code: cls.code,
          label: cls.name,
          status: cls.status,
          canDelete: !blockedHard,
          blockedReason: blockedHard
            ? "Không thể xóa vĩnh viễn lớp đang có câu hỏi/bài học/đề thi. Hãy dùng Xóa mềm (ngưng hoạt động) để bảo toàn dữ liệu."
            : undefined,
          warnings,
          dependencies: {
            questions: qCount,
            topics: 0,
            lessons: lCount,
            exams: eCount,
            approvals: 0,
          },
        });
      }
      globalWarnings.push(
        "Xóa lớp tuyệt đối không xóa Ngành cha và không làm thay đổi các đề thi / snapshot đã tạo."
      );
    } else if (input.entityType === "QUESTIONS") {
      const qMap = new Map(bank.questions.map((q) => [q.id, q]));
      const versionMap = new Map(bank.versions.map((v) => [v.id, v]));
      for (const id of uniqueIds) {
        const q = qMap.get(id);
        if (!q) {
          items.push({
            id,
            code: id,
            label: "(Không tồn tại)",
            status: "UNKNOWN",
            canDelete: false,
            blockedReason: "Không tìm thấy câu hỏi.",
            warnings: [],
            dependencies: { questions: 0, topics: 0, lessons: 0, exams: 0, approvals: 0 },
          });
          continue;
        }
        const ver = versionMap.get(q.current_version_id);
        const examCount = allExamQuestions.filter(
          (eq) => eq.source_question_id === q.id
        ).length;
        const approvalCount = bank.approvals.filter(
          (a) => a.question_id === q.id
        ).length;
        const warnings: string[] = [];
        if (examCount > 0) {
          warnings.push(
            `Câu hỏi đã được sử dụng trong ${examCount} đề thi (snapshot đề thi cũ vẫn được bảo toàn nguyên vẹn).`
          );
        }
        if (approvalCount > 0) {
          warnings.push(
            `Câu hỏi có ${approvalCount} bản ghi lịch sử phê duyệt bất biến.`
          );
        }

        const blockedHard =
          input.mode === "HARD" && (examCount > 0 || approvalCount > 0);
        items.push({
          id: q.id,
          code: q.code,
          label: (ver?.stem_html ?? q.code).slice(0, 120),
          status: q.status,
          canDelete: !blockedHard,
          blockedReason: blockedHard
            ? "Không thể xóa vĩnh viễn câu hỏi đã có trong đề thi hoặc có lịch sử phê duyệt bất biến. Hãy dùng Xóa mềm (Lưu trữ)."
            : undefined,
          warnings,
          dependencies: {
            questions: 0,
            topics: 0,
            lessons: 0,
            exams: examCount,
            approvals: approvalCount,
          },
        });
      }
      globalWarnings.push(
        "Lịch sử phê duyệt (QuestionApprovals), nhật ký kiểm toán (ActivityLogs) và snapshot đề thi cũ luôn được giữ nguyên bất biến."
      );
    } else if (input.entityType === "EXAMS") {
      const [allExamVersions, allExamExports] = await Promise.all([
        getTableStore().getAll("ExamVersions"),
        getTableStore().getAll("ExamExports"),
      ]);
      const examMap = new Map(allExams.map((e) => [e.id, e]));
      for (const id of uniqueIds) {
        const ex = examMap.get(id);
        if (!ex) {
          items.push({
            id,
            code: id,
            label: "(Không tồn tại)",
            status: "UNKNOWN",
            canDelete: false,
            blockedReason: "Không tìm thấy đề thi.",
            warnings: [],
            dependencies: { questions: 0, topics: 0, lessons: 0, exams: 0, approvals: 0 },
          });
          continue;
        }
        const vers = allExamVersions.filter((v) => v.exam_id === ex.id);
        const exportCount = allExamExports.filter((exp) => exp.exam_id === ex.id).length;
        const warnings: string[] = [];
        if (ex.status === "LOCKED") {
          warnings.push("Đề thi này đang ở trạng thái ĐÃ KHÓA chính thức.");
        }
        if (exportCount > 0) {
          warnings.push(`Đề thi đã có ${exportCount} lượt xuất file Word/PDF.`);
        }
        const blockedHard =
          input.mode === "HARD" && (ex.status === "LOCKED" || exportCount > 0);
        items.push({
          id: ex.id,
          code: ex.code,
          label: `${ex.title} (${vers.length} mã đề)`,
          status: ex.status,
          canDelete: !blockedHard,
          blockedReason: blockedHard
            ? "Không thể xóa vĩnh viễn đề thi đã khóa hoặc đã xuất file. Hãy dùng Xóa mềm (Lưu trữ) để bảo toàn snapshot."
            : undefined,
          warnings,
          dependencies: {
            questions: vers.length,
            topics: 0,
            lessons: 0,
            exams: exportCount,
            approvals: 0,
          },
        });
      }
      globalWarnings.push(
        "Xóa mềm sẽ chuyển đề thi sang trạng thái Lưu trữ (ARCHIVED) và giữ nguyên toàn bộ snapshot đề thi, có thể khôi phục bất cứ lúc nào."
      );
    }

    return {
      entityType: input.entityType,
      mode: input.mode,
      totalRequested: uniqueIds.length,
      deletableCount: items.filter((i) => i.canDelete).length,
      blockedCount: items.filter((i) => !i.canDelete).length,
      items,
      globalWarnings,
    };
  }

  async execute(
    actor: ActorContext | null,
    input: {
      entityType: BulkDeleteEntityType;
      ids: string[];
      mode: BulkDeleteMode;
      confirmPhrase: string;
      hardDeleteConfirmPhrase?: string;
      confirmSuperAdminEmail?: string;
      reason: string;
    }
  ): Promise<BulkDeleteExecutionResult> {
    const active = assertSuperAdmin(actor);

    if (input.confirmPhrase.trim() !== BULK_DELETE_CONFIRM_PHRASE) {
      throw new Error(
        `Cụm từ xác nhận không chính xác. Vui lòng nhập đúng: "${BULK_DELETE_CONFIRM_PHRASE}".`
      );
    }

    if (input.reason.trim().length < 5) {
      throw new Error("Vui lòng nhập lý do xóa dữ liệu (tối thiểu 5 ký tự) để lưu nhật ký kiểm toán.");
    }

    if (input.mode === "HARD") {
      if (input.hardDeleteConfirmPhrase?.trim() !== HARD_DELETE_CONFIRM_PHRASE) {
        throw new Error(
          `Xóa vĩnh viễn yêu cầu nhập thêm cụm từ xác nhận riêng: "${HARD_DELETE_CONFIRM_PHRASE}".`
        );
      }
      if (
        (input.confirmSuperAdminEmail ?? "").trim().toLowerCase() !==
        active.user.email.toLowerCase()
      ) {
        throw new Error(
          "Xác thực lại tài khoản Super Admin thất bại: Email xác nhận không khớp tài khoản đang đăng nhập."
        );
      }
    }

    const preview = await this.preview(active, {
      entityType: input.entityType,
      ids: input.ids,
      mode: input.mode,
    });

    const store = getTableStore();
    const ts = nowIso();
    const succeededIds: string[] = [];
    const failedItems: Array<{ id: string; label: string; reason: string }> = [];

    for (const item of preview.items) {
      if (!item.canDelete) {
        failedItems.push({
          id: item.id,
          label: item.label,
          reason: item.blockedReason ?? "Không đủ điều kiện xóa.",
        });
        continue;
      }

      try {
        if (input.entityType === "LEGACY_SUBJECTS") {
          if (input.mode === "SOFT") {
            await store.updateById("Subjects", item.id, {
              status: "INACTIVE",
              updated_at: ts,
              updated_by: active.user.id,
            });
          } else {
            await store.deleteById("Subjects", item.id);
          }
        } else if (input.entityType === "CLASSES") {
          if (input.mode === "SOFT") {
            await store.updateById("Classes", item.id, {
              status: "INACTIVE",
              updated_at: ts,
              updated_by: active.user.id,
            });
          } else {
            await store.deleteById("Classes", item.id);
          }
        } else if (input.entityType === "QUESTIONS") {
          if (input.mode === "SOFT") {
            await store.updateById("Questions", item.id, {
              status: "ARCHIVED",
              updated_at: ts,
              updated_by: active.user.id,
            });
          } else {
            // Hard delete only safe unreferenced questions; NEVER touch QuestionApprovals or ExamQuestions
            const qlLinks = (await store.getAll("QuestionLessons")).filter(
              (l) => l.question_id === item.id
            );
            for (const l of qlLinks) {
              await store.deleteById("QuestionLessons", l.id);
            }
            const versions = await questionsRepo.listVersionsByQuestion(item.id);
            const allOpts = await store.getAll("QuestionOptions");
            const verSet = new Set(versions.map((v) => v.id));
            for (const opt of allOpts) {
              if (verSet.has(opt.question_version_id ?? "")) {
                await store.deleteById("QuestionOptions", opt.id);
              }
            }
            for (const v of versions) {
              await store.deleteById("QuestionVersions", v.id);
            }
            const subs = (await approvalsRepo.listSubmissions()).filter(
              (s) => s.question_id === item.id
            );
            for (const s of subs) {
              await store.deleteById("QuestionSubmissions", s.id);
            }
            await store.deleteById("Questions", item.id);
          }
        } else if (input.entityType === "EXAMS") {
          if (input.mode === "SOFT") {
            await store.updateById("Exams", item.id, {
              status: "ARCHIVED",
              updated_at: ts,
              updated_by: active.user.id,
            });
          } else {
            const versions = (await store.getAll("ExamVersions")).filter(
              (v) => v.exam_id === item.id
            );
            const verSet = new Set(versions.map((v) => v.id));
            const examQs = await store.getAll("ExamQuestions");
            for (const eq of examQs) {
              if (verSet.has(eq.exam_version_id ?? "")) {
                await store.deleteById("ExamQuestions", eq.id);
              }
            }
            for (const v of versions) {
              await store.deleteById("ExamVersions", v.id);
            }
            await store.deleteById("Exams", item.id);
          }
        }
        succeededIds.push(item.id);
      } catch (err) {
        failedItems.push({
          id: item.id,
          label: item.label,
          reason: err instanceof Error ? err.message : "Lỗi hệ thống khi xóa.",
        });
      }
    }

    await logAudit({
      userId: active.user.id,
      userEmail: active.user.email,
      action: input.mode === "HARD" ? "BULK_DELETE_HARD" : "BULK_DELETE_SOFT",
      entityType: input.entityType,
      entityId: `bulk_${input.entityType.toLowerCase()}`,
      changes: {
        role: "SUPER_ADMIN",
        mode: input.mode,
        entityType: input.entityType,
        reason: input.reason.trim(),
        totalProcessed: preview.items.length,
        succeededCount: succeededIds.length,
        failedCount: failedItems.length,
        succeededIds,
        failedItems,
      },
    });

    return {
      entityType: input.entityType,
      mode: input.mode,
      totalProcessed: preview.items.length,
      succeededCount: succeededIds.length,
      failedCount: failedItems.length,
      succeededIds,
      failedItems,
      executedAt: ts,
    };
  }

  async restore(
    actor: ActorContext | null,
    input: {
      entityType: BulkDeleteEntityType;
      ids: string[];
      reason?: string;
    }
  ): Promise<{ restoredCount: number; restoredIds: string[] }> {
    const active = assertSuperAdmin(actor);
    const uniqueIds = Array.from(new Set(input.ids.map((x) => x.trim()).filter(Boolean)));
    const store = getTableStore();
    const ts = nowIso();
    const restoredIds: string[] = [];

    for (const id of uniqueIds) {
      if (input.entityType === "LEGACY_SUBJECTS") {
        const updated = await store.updateById("Subjects", id, {
          status: "ACTIVE",
          updated_at: ts,
          updated_by: active.user.id,
        });
        if (updated) restoredIds.push(id);
      } else if (input.entityType === "CLASSES") {
        const updated = await store.updateById("Classes", id, {
          status: "ACTIVE",
          updated_at: ts,
          updated_by: active.user.id,
        });
        if (updated) restoredIds.push(id);
      } else if (input.entityType === "QUESTIONS") {
        const updated = await store.updateById("Questions", id, {
          status: "DRAFT",
          updated_at: ts,
          updated_by: active.user.id,
        });
        if (updated) restoredIds.push(id);
      } else if (input.entityType === "EXAMS") {
        const updated = await store.updateById("Exams", id, {
          status: "DRAFT",
          updated_at: ts,
          updated_by: active.user.id,
        });
        if (updated) restoredIds.push(id);
      }
    }

    await logAudit({
      userId: active.user.id,
      userEmail: active.user.email,
      action: "BULK_RESTORE",
      entityType: input.entityType,
      entityId: `restore_${input.entityType.toLowerCase()}`,
      changes: {
        role: "SUPER_ADMIN",
        entityType: input.entityType,
        reason: (input.reason ?? "Khôi phục dữ liệu xóa mềm").trim(),
        restoredCount: restoredIds.length,
        restoredIds,
      },
    });

    return { restoredCount: restoredIds.length, restoredIds };
  }
}

export const bulkDeleteService = new BulkDeleteService();
