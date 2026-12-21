import { logAudit } from "@/lib/audit/logger";
import { blueprintsRepo, curriculumRepo } from "@/lib/db/curriculum-repositories";
import { examsRepo } from "@/lib/db/exam-repositories";
import { questionsRepo } from "@/lib/db/question-repositories";
import { classesRepo, settingsRepo, subjectsRepo } from "@/lib/db/repositories";
import { assertPermission } from "@/lib/rbac/authorization";
import { createId, nowIso, safeJsonParse } from "@/lib/utils";
import { generateExamSchema } from "@/lib/validators/phase4";
import { APP_DEFAULTS } from "@/shared/constants/app-constants";
import { BusinessRuleError, NotFoundError } from "@/shared/domain/errors";
import { QuestionSelectionStrategyFactory } from "@/modules/exams/domain/selection-strategy";
import { ExamSnapshotFactory } from "@/modules/exams/domain/snapshot-factory";
import { departmentClassService } from "@/modules/classes/application/department-class-service";
import { questionSelectionService } from "@/modules/exams/application/question-selection-service";
import { getStudyOutlineWithQuestions } from "@/lib/services/outline-service";
import {
  assertValidHierarchyAndLessons,
  buildQuestionLessonMap,
  formatLessonLabel,
  listAllQuestionLessonLinks,
} from "@/modules/questions/application/question-lesson-service";
import type {
  ActorContext,
  ExamBlueprintItemRecord,
  ExamQuestionRecord,
  ExamRecord,
  ExamVersionRecord,
  FrozenQuestionSnapshot,
  LessonRecord,
  QuestionOptionRecord,
} from "@/types/domain";

export interface ExamVersionDetail extends ExamVersionRecord {
  questions: Array<ExamQuestionRecord & { snapshot: FrozenQuestionSnapshot }>;
}

export interface ExamDetail extends ExamRecord {
  class_name: string;
  subject_name: string;
  versions: ExamVersionDetail[];
}

export interface ExamListItem extends ExamRecord {
  class_name: string;
  subject_name: string;
  variant_codes: string[];
  question_count: number;
}

const EMPTY_SNAPSHOT: FrozenQuestionSnapshot = {
  source_code: "",
  source_version_number: 1,
  question_type: "SINGLE_CHOICE",
  difficulty_level: "REMEMBER",
  topic_id: "",
  stem_html: "",
  passage_text: "",
  scripture_citation: "",
  options: [],
  correct_keys: [],
  answer_key_text: "",
  explanation_html: "",
  rubric_text: "",
  attachment_ids: [],
};

/**
 * High-level Exam Orchestrator (OOP + Strategy + Factory + Zero N+1).
 */
export class ExamGeneratorService {
  async generate(actor: ActorContext | null, rawInput: unknown): Promise<ExamDetail> {
    const active = assertPermission(actor, "exams", "CREATE");
    const input = generateExamSchema.parse(rawInput);

    await departmentClassService.assertValidDepartmentClass(active, {
      departmentId: input.department_id,
      classId: input.class_id,
    });

    const [cls, sub, bank, topics, existingExams, churchSetting, questionLessonLinks] =
      await Promise.all([
        classesRepo.findById(input.class_id),
        subjectsRepo.findById(input.subject_id),
        questionsRepo.loadBankSnapshot(),
        curriculumRepo.listTopics(),
        examsRepo.listExams(),
        settingsRepo.getByKey("church_name"),
        listAllQuestionLessonLinks(),
      ]);

    if (!cls) throw new NotFoundError("Ngành/Lớp không tồn tại.");
    if (!sub) throw new NotFoundError("Môn học không tồn tại.");

    const cleanSelectedLessonIds = Array.from(
      new Set(input.selected_lesson_ids.map((x) => x.trim()).filter(Boolean))
    );
    let selectedLessons: LessonRecord[] = [];
    if (cleanSelectedLessonIds.length > 0 || input.require_lessons) {
      const checked = await assertValidHierarchyAndLessons({
        departmentId: input.department_id || undefined,
        classId: input.class_id,
        lessonIds: cleanSelectedLessonIds,
        requireLessons: true,
      });
      selectedLessons = checked.lessons;
    }

    const questionLessonMap = buildQuestionLessonMap(
      bank.questions,
      questionLessonLinks
    );

    const versionMap = new Map(bank.versions.map((v) => [v.id, v]));
    const optionsByVersion = new Map<string, QuestionOptionRecord[]>();
    for (const o of bank.options) {
      const arr = optionsByVersion.get(o.question_version_id) ?? [];
      arr.push(o);
      optionsByVersion.set(o.question_version_id, arr);
    }

    // Hard Invariant INV-01: Official APPROVED question pool ONLY
    let officialPool = bank.questions.filter(
      (q) =>
        q.status === "APPROVED" &&
        Boolean(q.approved_version_id) &&
        versionMap.has(q.approved_version_id) &&
        q.class_id === input.class_id &&
        q.subject_id === input.subject_id
    );

    // STRICT Outline-Scoped Filtering: when creating exam from a Study Outline,
    // ONLY draw from the questions inside that Study Outline!
    let selectedOutlineTitle = "";
    if (input.outline_id) {
      const outline = await getStudyOutlineWithQuestions(active, input.outline_id);
      if (input.department_id && outline.department_id && outline.department_id !== input.department_id) {
        throw new BusinessRuleError(
          "Đề cương được chọn không thuộc Ngành hiện tại.",
          "OUTLINE_DEPARTMENT_MISMATCH"
        );
      }
      if (outline.class_id !== input.class_id) {
        throw new BusinessRuleError(
          "Đề cương được chọn không thuộc Lớp học hiện tại.",
          "OUTLINE_CLASS_MISMATCH"
        );
      }
      if (outline.subject_id !== input.subject_id) {
        throw new BusinessRuleError(
          "Đề cương được chọn không thuộc Môn học hiện tại.",
          "OUTLINE_SUBJECT_MISMATCH"
        );
      }
      const outlineQSet = new Set(outline.question_ids);
      officialPool = officialPool.filter((q) => outlineQSet.has(q.id));
      selectedOutlineTitle = outline.title;
    }

    // STRICT Lesson-Scoped Filtering: NEVER pick questions outside selected lessons!
    if (selectedLessons.length > 0) {
      officialPool = questionSelectionService.filterOfficialPoolByLessons({
        officialPool,
        questionLessonMap,
        selectedLessonIds: selectedLessons.map((l) => l.id),
      });
    }

    // STRICT Topic-Scoped Filtering (Ngành -> Lớp -> Môn học -> Chủ đề)
    const cleanSelectedTopicIds = Array.from(
      new Set(input.selected_topic_ids.map((x) => x.trim()).filter(Boolean))
    );
    const topicById = new Map(topics.map((t) => [t.id, t]));
    const selectedTopics = [];
    if (cleanSelectedTopicIds.length > 0 || input.require_topics) {
      if (cleanSelectedTopicIds.length === 0) {
        throw new BusinessRuleError(
          "Vui lòng chọn ít nhất một Chủ đề thuộc Môn học đã chọn để tạo đề thi.",
          "TOPIC_REQUIRED"
        );
      }
      for (const tid of cleanSelectedTopicIds) {
        const topic = topicById.get(tid);
        if (!topic) {
          throw new BusinessRuleError(
            "Một chủ đề được chọn không tồn tại trong hệ thống.",
            "TOPIC_NOT_FOUND"
          );
        }
        if (topic.status !== "ACTIVE") {
          throw new BusinessRuleError(
            `Chủ đề "${topic.name}" đã tạm ngưng hoạt động.`,
            "TOPIC_INACTIVE"
          );
        }
        if (topic.subject_id !== input.subject_id) {
          throw new BusinessRuleError(
            `Chủ đề "${topic.name}" không thuộc Môn học "${sub.name}".`,
            "TOPIC_SUBJECT_MISMATCH"
          );
        }
        selectedTopics.push(topic);
      }
      const selectedTopicSet = new Set(selectedTopics.map((t) => t.id));
      officialPool = officialPool.filter(
        (q) => Boolean(q.topic_id) && selectedTopicSet.has(q.topic_id)
      );
    }

    let blueprintItems: ExamBlueprintItemRecord[] = [];
    let blueprintSnapshot: Record<string, unknown> = {
      outline_id: input.outline_id || "",
      outline_title: selectedOutlineTitle,
      selected_lesson_ids: selectedLessons.map((l) => l.id),
      selected_lesson_labels: selectedLessons.map((l) => formatLessonLabel(l)),
      selected_topic_ids: selectedTopics.map((t) => t.id),
      selected_topic_names: selectedTopics.map((t) => t.name),
    };

    const isDirectOutlineRandom =
      input.selection_mode === "AUTO" &&
      !input.blueprint_id &&
      Boolean(input.outline_id);

    const isDirectLessonRandom =
      input.selection_mode === "AUTO" &&
      !input.blueprint_id &&
      !isDirectOutlineRandom &&
      selectedLessons.length > 0;

    const isDirectTopicRandom =
      input.selection_mode === "AUTO" &&
      !input.blueprint_id &&
      !isDirectOutlineRandom &&
      !isDirectLessonRandom &&
      selectedTopics.length > 0;

    if (isDirectOutlineRandom) {
      const counts = input.random_counts ?? { mcq: 10, essay: 3, prayer: 1 };
      const totalNeed = counts.mcq + counts.essay + counts.prayer;
      if (totalNeed <= 0) {
        throw new BusinessRuleError(
          "Tổng số câu cần rút từ Đề cương phải lớn hơn 0.",
          "EMPTY_OUTLINE_RANDOM_COUNTS"
        );
      }
      const perPoint = Number((input.total_points / totalNeed).toFixed(4));
      const tsNow = nowIso();
      const synthetic: ExamBlueprintItemRecord[] = [];
      if (counts.mcq > 0) {
        synthetic.push({
          id: "syn_mcq",
          blueprint_id: "",
          topic_id: "",
          lesson_id: "",
          difficulty_level: "REMEMBER",
          question_type: "SINGLE_CHOICE",
          question_count: counts.mcq,
          points_per_question: perPoint,
          total_points: Number((counts.mcq * perPoint).toFixed(2)),
          created_at: tsNow,
          updated_at: tsNow,
        });
      }
      if (counts.essay > 0) {
        synthetic.push({
          id: "syn_essay",
          blueprint_id: "",
          topic_id: "",
          lesson_id: "",
          difficulty_level: "UNDERSTAND",
          question_type: "SHORT_ESSAY",
          question_count: counts.essay,
          points_per_question: perPoint,
          total_points: Number((counts.essay * perPoint).toFixed(2)),
          created_at: tsNow,
          updated_at: tsNow,
        });
      }
      if (counts.prayer > 0) {
        synthetic.push({
          id: "syn_prayer",
          blueprint_id: "",
          topic_id: "",
          lesson_id: "",
          difficulty_level: "APPLY",
          question_type: "PASSAGE_SCRIPTURE",
          question_count: counts.prayer,
          points_per_question: perPoint,
          total_points: Number((counts.prayer * perPoint).toFixed(2)),
          created_at: tsNow,
          updated_at: tsNow,
        });
      }
      blueprintItems = synthetic;
      blueprintSnapshot = {
        ...blueprintSnapshot,
        random_counts: counts,
      };
    } else if (
      input.selection_mode !== "MANUAL" &&
      !isDirectLessonRandom &&
      !isDirectTopicRandom
    ) {
      if (!input.blueprint_id) {
        throw new BusinessRuleError(
          "Chế độ Tự động / Kết hợp bắt buộc chọn Ma trận đề thi hoặc chọn Chủ đề / Bài học với số lượng câu hỏi.",
          "BLUEPRINT_REQUIRED"
        );
      }
      const blueprint = await blueprintsRepo.findById(input.blueprint_id);
      if (!blueprint) throw new NotFoundError("Không tìm thấy Ma trận đề thi.");
      blueprintItems = await blueprintsRepo.listItemsByBlueprint(blueprint.id);
      blueprintSnapshot = {
        ...blueprintSnapshot,
        blueprint,
        items: blueprintItems,
      };
    }

    // Delegate selection algorithm to Lesson-Scoped, Topic-Scoped, or Strategy Pattern
    let selectedSlots;
    if (isDirectLessonRandom) {
      selectedSlots = questionSelectionService.selectRandomFromSelectedLessons({
        lessonScopedPool: officialPool,
        selectedLessons,
        questionLessonMap,
        questionCount: input.question_count ?? 10,
        totalPoints: input.total_points,
        avoidRecentReuse: input.avoid_recent_reuse,
      });
    } else if (isDirectTopicRandom) {
      const need = input.question_count ?? 10;
      if (officialPool.length < need) {
        const shortage = need - officialPool.length;
        const breakdown = selectedTopics
          .map((t) => {
            const c = officialPool.filter((q) => q.topic_id === t.id).length;
            return `- ${t.name}: ${c} câu đã duyệt`;
          })
          .join("\n");
        throw new BusinessRuleError(
          `Không đủ câu hỏi đã phê duyệt trong các chủ đề đã chọn (cần ${need} câu, hiện có ${officialPool.length} câu, thiếu ${shortage} câu).\n${breakdown}\nHệ thống tuyệt đối không tự động lấy câu hỏi ngoài phạm vi chủ đề đã chọn.`,
          "INSUFFICIENT_TOPIC_QUESTIONS"
        );
      }
      const ordered = ExamSnapshotFactory.shuffle(officialPool).slice(0, need);
      const basePts = Number((input.total_points / ordered.length).toFixed(2));
      let rem = Number(input.total_points.toFixed(2));
      selectedSlots = ordered.map((q, idx) => {
        const pts =
          idx === ordered.length - 1
            ? Number(Math.max(0.25, rem).toFixed(2))
            : basePts;
        rem = Number((rem - pts).toFixed(2));
        return {
          question: q,
          points: pts,
          sectionTitle:
            q.question_type === "SHORT_ESSAY" || q.question_type === "LONG_ESSAY"
              ? "Phần Tự luận"
              : "Phần Trắc nghiệm",
        };
      });
    } else {
      selectedSlots = QuestionSelectionStrategyFactory.create(
        input.selection_mode
      ).select({
        officialPool,
        blueprintItems,
        selectedQuestionIds: input.selected_question_ids,
        totalPoints: input.total_points,
        avoidRecentReuse: input.avoid_recent_reuse,
        topicNames: new Map(topics.map((t) => [t.id, t.name])),
      });
    }

    const sumPoints = Number(
      selectedSlots.reduce((sum, s) => sum + s.points, 0).toFixed(2)
    );
    if (
      input.selection_mode !== "MANUAL" &&
      Math.abs(sumPoints - input.total_points) > APP_DEFAULTS.POINTS_TOLERANCE
    ) {
      throw new BusinessRuleError(
        `Tổng điểm các câu hỏi (${sumPoints}đ) không khớp tổng điểm cấu hình (${input.total_points}đ).`,
        "TOTAL_POINTS_MISMATCH"
      );
    }

    const ts = nowIso();
    const examId = createId("exm");
    const examCodePrefix = `DE-${cls.code}-${String(existingExams.length + 1).padStart(3, "0")}`;
    const churchName = safeJsonParse<string>(
      churchSetting?.value_json,
      APP_DEFAULTS.CHURCH_NAME
    );

    let firstVersionId = "";
    const createdVersions: ExamVersionDetail[] = [];

    for (let vIdx = 0; vIdx < input.variant_count; vIdx++) {
      const variantCode = String(vIdx + 1).padStart(3, "0");
      const versionId = createId("exv");
      if (vIdx === 0) firstVersionId = versionId;

      // Always keep fixed section order: Phần 1 Trắc nghiệm -> Phần 2 Tự luận -> Câu Kinh.
      // When shuffling for another variant, shuffle ONLY within each section!
      const isMcqSlot = (s: (typeof selectedSlots)[number]) => {
        const t = s.question.question_type;
        return (
          t === "SINGLE_CHOICE" ||
          t === "MULTIPLE_CHOICE" ||
          t === "TRUE_FALSE" ||
          t === "IMAGE_BASED" ||
          t === "MATCHING"
        );
      };
      const isPrayerSlot = (s: (typeof selectedSlots)[number]) =>
        s.question.question_type === "PASSAGE_SCRIPTURE";

      const mcqBucket = selectedSlots.filter(isMcqSlot);
      const essayBucket = selectedSlots.filter(
        (s) => !isMcqSlot(s) && !isPrayerSlot(s)
      );
      const prayerBucket = selectedSlots.filter(isPrayerSlot);

      const shouldShuffle = vIdx > 0 && input.shuffle_questions;
      const slotsForVariant = [
        ...(shouldShuffle ? ExamSnapshotFactory.shuffle(mcqBucket) : mcqBucket),
        ...(shouldShuffle ? ExamSnapshotFactory.shuffle(essayBucket) : essayBucket),
        ...(shouldShuffle ? ExamSnapshotFactory.shuffle(prayerBucket) : prayerBucket),
      ];

      const examVer = await examsRepo.insertVersion({
        id: versionId,
        exam_id: examId,
        version_number: 1,
        exam_code: variantCode,
        header_config_json: JSON.stringify({
          church_name: churchName,
          exam_title: input.title,
          class_name: cls.name,
          subject_name: sub.name,
          duration_minutes: input.duration_minutes,
          exam_date: input.exam_date,
          exam_code: variantCode,
          instructions: APP_DEFAULTS.EXAM_INSTRUCTIONS,
          show_student_box: true,
        }),
        blueprint_snapshot_json: JSON.stringify(blueprintSnapshot),
        validation_report_json: "{}",
        is_locked: false,
        created_at: ts,
        created_by: active.user.id,
      });

      const examQuestionsInput = slotsForVariant.map((slot, idx) => {
        const approvedVer = versionMap.get(slot.question.approved_version_id)!;
        const verOpts = optionsByVersion.get(approvedVer.id) ?? [];
        const shouldShuffleOpts =
          input.shuffle_options && (vIdx > 0 || input.variant_count === 1);
        const snapshot: FrozenQuestionSnapshot = {
          ...ExamSnapshotFactory.createFrozenSnapshot(
            slot.question,
            approvedVer,
            verOpts,
            shouldShuffleOpts
          ),
          source_lesson_ids: questionLessonMap.get(slot.question.id) ?? [],
        };
        return {
          exam_version_id: versionId,
          source_question_id: slot.question.id,
          source_question_version_id: approvedVer.id,
          order_index: idx + 1,
          section_title: slot.sectionTitle,
          points: slot.points,
          question_snapshot_json: JSON.stringify(snapshot),
        };
      });

      const savedQuestions = await examsRepo.insertExamQuestions(examQuestionsInput);
      createdVersions.push({
        ...examVer,
        questions: savedQuestions.map((eq) => ({
          ...eq,
          snapshot: safeJsonParse<FrozenQuestionSnapshot>(
            eq.question_snapshot_json,
            EMPTY_SNAPSHOT
          ),
        })),
      });
    }

    const exam = await examsRepo.insertExam({
      id: examId,
      code: examCodePrefix,
      title: input.title,
      class_id: input.class_id,
      subject_id: input.subject_id,
      school_year_id: input.school_year_id,
      term_id: input.term_id,
      blueprint_id: input.blueprint_id,
      template_id: "",
      exam_type: input.exam_type,
      exam_date: input.exam_date,
      duration_minutes: input.duration_minutes,
      total_points: sumPoints,
      selection_mode: input.selection_mode,
      avoid_recent_reuse: input.avoid_recent_reuse,
      status: "DRAFT",
      current_version_id: firstVersionId,
      created_at: ts,
      updated_at: ts,
      created_by: active.user.id,
      updated_by: active.user.id,
    });

    for (const slot of selectedSlots) {
      await questionsRepo.updateQuestion(slot.question.id, {
        usage_count: slot.question.usage_count + 1,
        last_used_at: ts,
      });
    }

    await logAudit({
      userId: active.user.id,
      userEmail: active.user.email,
      action: "EXAM_GENERATE",
      entityType: "Exam",
      entityId: exam.id,
      changes: {
        code: exam.code,
        mode: input.selection_mode,
        variantCount: input.variant_count,
        questionCount: selectedSlots.length,
        totalPoints: sumPoints,
      },
    });

    return {
      ...exam,
      class_name: cls.name,
      subject_name: sub.name,
      versions: createdVersions,
    };
  }

  /** Zero N+1: uses single batchGet across Exams, ExamVersions, ExamQuestions. */
  async listForActor(actor: ActorContext | null): Promise<ExamListItem[]> {
    assertPermission(actor, "exams", "VIEW");

    const [snapshot, classes, subjects] = await Promise.all([
      examsRepo.loadAllExamsSnapshot(),
      classesRepo.list(),
      subjectsRepo.list(),
    ]);

    const classMap = new Map(classes.map((c) => [c.id, c.name]));
    const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));

    const versionsByExam = new Map<string, ExamVersionRecord[]>();
    for (const ver of snapshot.versions) {
      const list = versionsByExam.get(ver.exam_id) ?? [];
      list.push(ver);
      versionsByExam.set(ver.exam_id, list);
    }

    const countByVersion = new Map<string, number>();
    for (const eq of snapshot.questions) {
      countByVersion.set(
        eq.exam_version_id,
        (countByVersion.get(eq.exam_version_id) ?? 0) + 1
      );
    }

    return snapshot.exams
      .filter((exam) => exam.status !== "ARCHIVED")
      .map((exam) => {
        const versions = versionsByExam.get(exam.id) ?? [];
        return {
          ...exam,
          class_name: classMap.get(exam.class_id) ?? exam.class_id,
          subject_name: subjectMap.get(exam.subject_id) ?? exam.subject_id,
          variant_codes: versions.map((v) => v.exam_code),
          question_count: versions[0] ? (countByVersion.get(versions[0].id) ?? 0) : 0,
        };
      });
  }

  /** Soft-deletes (archives) an exam while preserving immutable versions & snapshots. */
  async deleteForActor(
    actor: ActorContext | null,
    examId: string
  ): Promise<{ deleted: true; examId: string; code: string; title: string }> {
    const active = assertPermission(actor, "exams", "DELETE");
    const exam = await examsRepo.findExamById(examId);
    if (!exam) throw new NotFoundError("Không tìm thấy đề thi.");

    if (exam.status === "LOCKED" && !active.roles.includes("SUPER_ADMIN")) {
      throw new BusinessRuleError(
        "Đề thi đã khóa chính thức. Chỉ Super Admin mới có quyền lưu trữ/xóa đề thi đã khóa.",
        "EXAM_LOCKED"
      );
    }

    await examsRepo.updateExam(exam.id, {
      status: "ARCHIVED",
      updated_by: active.user.id,
    });

    await logAudit({
      userId: active.user.id,
      userEmail: active.user.email,
      action: "EXAM_DELETE",
      entityType: "Exam",
      entityId: exam.id,
      changes: {
        code: exam.code,
        title: exam.title,
        previousStatus: exam.status,
        newStatus: "ARCHIVED",
      },
    });

    return { deleted: true, examId: exam.id, code: exam.code, title: exam.title };
  }

  /** Zero N+1: single batch load for exam versions & questions. */
  async getDetailForActor(
    actor: ActorContext | null,
    examId: string
  ): Promise<ExamDetail> {
    assertPermission(actor, "exams", "VIEW");
    const [snapshot, classes, subjects] = await Promise.all([
      examsRepo.loadAllExamsSnapshot(),
      classesRepo.list(),
      subjectsRepo.list(),
    ]);

    const exam = snapshot.exams.find((e) => e.id === examId);
    if (!exam) throw new NotFoundError("Không tìm thấy đề thi.");

    const versions = snapshot.versions.filter((v) => v.exam_id === exam.id);
    const qsByVersion = new Map<string, ExamQuestionRecord[]>();
    for (const eq of snapshot.questions) {
      const arr = qsByVersion.get(eq.exam_version_id) ?? [];
      arr.push(eq);
      qsByVersion.set(eq.exam_version_id, arr);
    }

    return {
      ...exam,
      class_name: classes.find((c) => c.id === exam.class_id)?.name ?? exam.class_id,
      subject_name: subjects.find((s) => s.id === exam.subject_id)?.name ?? exam.subject_id,
      versions: versions.map((ver) => ({
        ...ver,
        questions: (qsByVersion.get(ver.id) ?? []).map((eq) => ({
          ...eq,
          snapshot: safeJsonParse<FrozenQuestionSnapshot>(
            eq.question_snapshot_json,
            EMPTY_SNAPSHOT
          ),
        })),
      })),
    };
  }
}

const defaultExamGenerator = new ExamGeneratorService();

export const generateExam = (actor: ActorContext | null, rawInput: unknown) =>
  defaultExamGenerator.generate(actor, rawInput);

export const listExamsForActor = (actor: ActorContext | null) =>
  defaultExamGenerator.listForActor(actor);

export const getExamDetailForActor = (actor: ActorContext | null, examId: string) =>
  defaultExamGenerator.getDetailForActor(actor, examId);

export const deleteExamForActor = (actor: ActorContext | null, examId: string) =>
  defaultExamGenerator.deleteForActor(actor, examId);
