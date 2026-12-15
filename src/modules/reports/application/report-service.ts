import ExcelJS from "exceljs";
import { blueprintsRepo, curriculumRepo } from "@/lib/db/curriculum-repositories";
import { examsRepo } from "@/lib/db/exam-repositories";
import { questionsRepo } from "@/lib/db/question-repositories";
import { classesRepo, subjectsRepo, usersRepo } from "@/lib/db/repositories";
import { assertPermission } from "@/lib/rbac/authorization";
import { evaluateBlueprintMatrix } from "@/lib/services/blueprint-service";
import type { ActorContext, DifficultyLevel } from "@/types/domain";

export interface SystemReportBundle {
  generatedAt: string;
  summary: {
    totalQuestions: number;
    approvedQuestions: number;
    pendingQuestions: number;
    rejectedQuestions: number;
    revisionRequiredQuestions: number;
    totalExams: number;
    totalUsers: number;
  };
  byClass: Array<{ name: string; total: number; approved: number }>;
  bySubject: Array<{ name: string; total: number; approved: number }>;
  byDifficulty: Array<{ level: DifficultyLevel; count: number }>;
  approvalProgress: {
    draft: number;
    pendingStep1: number;
    pendingPriestStep2: number;
    approved: number;
    revisionRequired: number;
    rejected: number;
  };
  teacherActivity: Array<{
    name: string;
    email: string;
    createdCount: number;
    approvedCount: number;
  }>;
  topUsedQuestions: Array<{
    code: string;
    usageCount: number;
    subjectName: string;
  }>;
  matrixShortfalls: Array<{
    blueprintTitle: string;
    topicName: string;
    difficulty: DifficultyLevel;
    missing: number;
  }>;
  examsByClass: Array<{ className: string; examCount: number }>;
}

/**
 * Single-batch ReportService computing all 8 required reports with ZERO N+1 queries.
 */
export class ReportService {
  async generateBundle(actor: ActorContext | null): Promise<SystemReportBundle> {
    assertPermission(actor, "reports", "VIEW");

    const [bank, classes, subjects, users, examsSnap, blueprints, bpItems, topics] =
      await Promise.all([
        questionsRepo.loadBankSnapshot(),
        classesRepo.list(),
        subjectsRepo.list(),
        usersRepo.list(),
        examsRepo.loadAllExamsSnapshot(),
        blueprintsRepo.listBlueprints(),
        blueprintsRepo.listAllItems(),
        curriculumRepo.listTopics(),
      ]);

    const classMap = new Map(classes.map((c) => [c.id, c.name]));
    const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));
    const topicMap = new Map(topics.map((t) => [t.id, t.name]));

    const approvedQuestions = bank.questions.filter(
      (q) => q.status === "APPROVED" && Boolean(q.approved_version_id)
    );

    const byClass = classes.map((c) => {
      const qs = bank.questions.filter((q) => q.class_id === c.id);
      return {
        name: c.name,
        total: qs.length,
        approved: qs.filter((q) => q.status === "APPROVED").length,
      };
    });

    const bySubject = subjects.map((s) => {
      const qs = bank.questions.filter((q) => q.subject_id === s.id);
      return {
        name: s.name,
        total: qs.length,
        approved: qs.filter((q) => q.status === "APPROVED").length,
      };
    });

    const levels: DifficultyLevel[] = ["REMEMBER", "UNDERSTAND", "APPLY", "ANALYZE"];
    const byDifficulty = levels.map((level) => ({
      level,
      count: bank.questions.filter((q) => q.difficulty_level === level).length,
    }));

    const pendingSubs = bank.submissions.filter((s) => s.status === "PENDING");
    const approvalProgress = {
      draft: bank.questions.filter((q) => q.status === "DRAFT").length,
      pendingStep1: pendingSubs.filter((s) => s.current_step === 1).length,
      pendingPriestStep2: pendingSubs.filter((s) => s.current_step === 2).length,
      approved: approvedQuestions.length,
      revisionRequired: bank.questions.filter((q) => q.status === "REVISION_REQUIRED")
        .length,
      rejected: bank.questions.filter((q) => q.status === "REJECTED").length,
    };

    const teacherActivity = users
      .map((u) => {
        const created = bank.questions.filter((q) => q.created_by === u.id);
        return {
          name: u.full_name,
          email: u.email,
          createdCount: created.length,
          approvedCount: created.filter((q) => q.status === "APPROVED").length,
        };
      })
      .filter((t) => t.createdCount > 0)
      .sort((a, b) => b.createdCount - a.createdCount);

    const topUsedQuestions = [...bank.questions]
      .filter((q) => q.usage_count > 0)
      .sort((a, b) => b.usage_count - a.usage_count)
      .slice(0, 15)
      .map((q) => ({
        code: q.code,
        usageCount: q.usage_count,
        subjectName: subjectMap.get(q.subject_id) ?? q.subject_id,
      }));

    const matrixShortfalls: SystemReportBundle["matrixShortfalls"] = [];
    for (const bp of blueprints) {
      const items = bpItems.filter((i) => i.blueprint_id === bp.id);
      const val = evaluateBlueprintMatrix(bp, items, approvedQuestions, topicMap);
      for (const cell of val.cells) {
        if (cell.missing > 0) {
          matrixShortfalls.push({
            blueprintTitle: bp.title,
            topicName: cell.topicName,
            difficulty: cell.difficultyLevel,
            missing: cell.missing,
          });
        }
      }
    }

    const examCountByClass = new Map<string, number>();
    for (const ex of examsSnap.exams) {
      const cName = classMap.get(ex.class_id) ?? ex.class_id;
      examCountByClass.set(cName, (examCountByClass.get(cName) ?? 0) + 1);
    }
    const examsByClass = Array.from(examCountByClass.entries()).map(
      ([className, examCount]) => ({ className, examCount })
    );

    return {
      generatedAt: new Date().toISOString(),
      summary: {
        totalQuestions: bank.questions.length,
        approvedQuestions: approvedQuestions.length,
        pendingQuestions: bank.questions.filter((q) => q.status === "PENDING").length,
        rejectedQuestions: approvalProgress.rejected,
        revisionRequiredQuestions: approvalProgress.revisionRequired,
        totalExams: examsSnap.exams.length,
        totalUsers: users.length,
      },
      byClass,
      bySubject,
      byDifficulty,
      approvalProgress,
      teacherActivity,
      topUsedQuestions,
      matrixShortfalls,
      examsByClass,
    };
  }

  async exportToExcelBuffer(actor: ActorContext | null): Promise<Buffer> {
    assertPermission(actor, "reports", "EXPORT");
    const bundle = await this.generateBundle(actor);

    const wb = new ExcelJS.Workbook();
    const overview = wb.addWorksheet("TongQuan");
    overview.addRow(["Chỉ số", "Giá trị"]);
    overview.getRow(1).font = { bold: true };
    overview.addRow(["Tổng câu hỏi", bundle.summary.totalQuestions]);
    overview.addRow(["Đã phê duyệt (APPROVED)", bundle.summary.approvedQuestions]);
    overview.addRow(["Đang chờ duyệt", bundle.summary.pendingQuestions]);
    overview.addRow(["Cần chỉnh sửa", bundle.summary.revisionRequiredQuestions]);
    overview.addRow(["Bị từ chối", bundle.summary.rejectedQuestions]);
    overview.addRow(["Tổng số đề thi", bundle.summary.totalExams]);
    overview.addRow(["Tổng số tài khoản", bundle.summary.totalUsers]);

    const classSheet = wb.addWorksheet("CauHoiTheoLop");
    classSheet.addRow(["Ngành / Lớp", "Tổng số câu", "Đã phê duyệt"]);
    classSheet.getRow(1).font = { bold: true };
    bundle.byClass.forEach((c) => classSheet.addRow([c.name, c.total, c.approved]));

    const subSheet = wb.addWorksheet("CauHoiTheoMon");
    subSheet.addRow(["Môn học", "Tổng số câu", "Đã phê duyệt"]);
    subSheet.getRow(1).font = { bold: true };
    bundle.bySubject.forEach((s) => subSheet.addRow([s.name, s.total, s.approved]));

    const shortfallSheet = wb.addWorksheet("CauHoiConThieu");
    shortfallSheet.addRow(["Ma trận", "Chủ đề", "Mức độ", "Thiếu (câu)"]);
    shortfallSheet.getRow(1).font = { bold: true };
    bundle.matrixShortfalls.forEach((m) =>
      shortfallSheet.addRow([m.blueprintTitle, m.topicName, m.difficulty, m.missing])
    );

    const buf = await wb.xlsx.writeBuffer();
    return Buffer.from(buf);
  }
}

