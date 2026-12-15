import { curriculumRepo } from "@/lib/db/curriculum-repositories";
import { questionsRepo } from "@/lib/db/question-repositories";
import { classesRepo, subjectsRepo } from "@/lib/db/repositories";
import { createBlueprint } from "@/lib/services/blueprint-service";
import { ExamGeneratorService } from "@/lib/services/exam-generator-service";
import { departmentClassService } from "@/modules/classes/application/department-class-service";
import { AI_DISCLAIMER } from "@/modules/ai/domain/ai-provider";
import { BusinessRuleError, NotFoundError } from "@/shared/domain/errors";
import type {
  ActorContext,
  DifficultyLevel,
  ExamType,
  QuestionType,
} from "@/types/domain";
import { AiCoreOrchestrator } from "../application/orchestrator";
import type { ILlmProvider } from "../domain/types";

export interface ProposedMatrixRow {
  topic_id: string;
  topic_name: string;
  difficulty_level: DifficultyLevel;
  question_type: QuestionType | "ANY";
  question_count: number;
  available_approved: number;
  missing: number;
  points_per_question: number;
  total_points: number;
}

export interface ProposeBlueprintInput {
  department_id?: string;
  class_id: string;
  subject_id: string;
  title?: string;
  exam_type?: ExamType;
  total_questions: number;
  total_points: number;
  duration_minutes: number;
  difficulty_ratios?: Partial<Record<DifficultyLevel, number>>;
  save_as_draft?: boolean;
  providerOverride?: ILlmProvider;
}

export interface ProposeBlueprintOutput {
  jobId: string;
  className: string;
  subjectName: string;
  totalQuestions: number;
  totalPoints: number;
  durationMinutes: number;
  totalApprovedAvailable: number;
  rows: ProposedMatrixRow[];
  warnings: string[];
  savedBlueprintId?: string;
  disclaimer: string;
}

const DEFAULT_RATIOS: Record<DifficultyLevel, number> = {
  REMEMBER: 40,
  UNDERSTAND: 30,
  APPLY: 20,
  ANALYZE: 10,
};

const LEVELS: DifficultyLevel[] = ["REMEMBER", "UNDERSTAND", "APPLY", "ANALYZE"];

export class AiExamBuilderAgent {
  /**
   * Proposes a balanced Exam Blueprint Matrix grounded strictly in APPROVED questions
   * for the selected Department -> Class -> Subject.
   */
  static async proposeBlueprint(
    actor: ActorContext | null,
    input: ProposeBlueprintInput
  ): Promise<ProposeBlueprintOutput> {
    const [allClasses, subject, topics, bank] = await Promise.all([
      classesRepo.list(),
      subjectsRepo.findById(input.subject_id),
      curriculumRepo.listTopics(),
      questionsRepo.loadBankSnapshot(),
    ]);

    const cls = allClasses.find((c) => c.id === input.class_id);
    if (!cls) throw new NotFoundError("Không tìm thấy Lớp học đã chọn.");
    if (!subject) throw new NotFoundError("Không tìm thấy Môn học đã chọn.");

    if (actor) {
      await departmentClassService.assertValidDepartmentClass(actor, {
        departmentId: input.department_id,
        classId: input.class_id,
      });
    }

    const totalQ = Math.min(Math.max(Math.floor(input.total_questions || 10), 1), 100);
    const totalPts = Math.max(Number(input.total_points || 10), 1);
    const duration = Math.max(Math.floor(input.duration_minutes || 45), 5);

    const execution = await AiCoreOrchestrator.execute<string>({
      actor,
      agentCode: "EXAM_BUILDER",
      taskType: "CREATE_BLUEPRINT",
      requiredPermission: "CREATE",
      scope: { classId: cls.id, subjectId: subject.id },
      taskInstruction: `Đề xuất ma trận ${totalQ} câu (${totalPts} điểm, ${duration} phút) cho ${cls.name} – ${subject.name}.`,
      userInput: `Ma trận đề thi ${cls.name} - ${subject.name} (${totalQ} câu, ${totalPts} điểm)`,
      providerOverride:
        input.providerOverride ?? {
          name: "MATRIX_OPTIMIZER",
          async generate() {
            return {
              provider: "MATRIX_OPTIMIZER",
              model: "balanced-bloom-v1",
              text: "OK",
              inputTokens: 40,
              outputTokens: 20,
              latencyMs: 3,
            };
          },
        },
    });

    // Hard QL-01 Invariant: ONLY APPROVED questions with valid approved_version_id
    const versionSet = new Set(bank.versions.map((v) => v.id));
    const approvedPool = bank.questions.filter(
      (q) =>
        q.status === "APPROVED" &&
        Boolean(q.approved_version_id) &&
        versionSet.has(q.approved_version_id) &&
        q.class_id === cls.id &&
        q.subject_id === subject.id
    );

    const subjectTopics = topics.filter(
      (t) => t.subject_id === subject.id && t.status === "ACTIVE"
    );
    const topicMap = new Map(subjectTopics.map((t) => [t.id, t.name]));

    // Allocate questions across Bloom levels according to ratios
    const ratios: Record<DifficultyLevel, number> = {
      REMEMBER: input.difficulty_ratios?.REMEMBER ?? DEFAULT_RATIOS.REMEMBER,
      UNDERSTAND: input.difficulty_ratios?.UNDERSTAND ?? DEFAULT_RATIOS.UNDERSTAND,
      APPLY: input.difficulty_ratios?.APPLY ?? DEFAULT_RATIOS.APPLY,
      ANALYZE: input.difficulty_ratios?.ANALYZE ?? DEFAULT_RATIOS.ANALYZE,
    };
    const ratioSum = Object.values(ratios).reduce((s, v) => s + v, 0) || 100;

    const targetPerLevel: Record<DifficultyLevel, number> = {
      REMEMBER: 0,
      UNDERSTAND: 0,
      APPLY: 0,
      ANALYZE: 0,
    };
    let allocated = 0;
    for (const lvl of LEVELS) {
      const count = Math.floor((totalQ * ratios[lvl]) / ratioSum);
      targetPerLevel[lvl] = count;
      allocated += count;
    }
    // Distribute remainder starting from REMEMBER
    let rem = totalQ - allocated;
    for (let i = 0; rem > 0; i = (i + 1) % LEVELS.length) {
      targetPerLevel[LEVELS[i]] += 1;
      rem -= 1;
    }

    const ptsPerQ = Number((totalPts / totalQ).toFixed(2));
    const rows: ProposedMatrixRow[] = [];
    const warnings: string[] = [];

    // Group approved pool by topic + level so proposals match actual approved inventory when possible
    const candidateTopics =
      subjectTopics.length > 0
        ? subjectTopics
        : [{ id: "", name: "Chủ đề chung" }];

    for (const lvl of LEVELS) {
      const need = targetPerLevel[lvl];
      if (need <= 0) continue;

      // Pick topic with most approved questions at this level, else first topic
      const rankedTopics = candidateTopics
        .map((t) => ({
          id: t.id,
          name: topicMap.get(t.id) ?? t.name,
          available: approvedPool.filter(
            (q) =>
              q.difficulty_level === lvl && (!t.id || q.topic_id === t.id)
          ).length,
        }))
        .sort((a, b) => b.available - a.available);

      const chosen = rankedTopics[0];
      const missing = Math.max(0, need - chosen.available);
      if (missing > 0) {
        warnings.push(
          `Chủ đề "${chosen.name}" ở mức độ ${lvl} đang thiếu ${missing} câu đã phê duyệt (cần ${need}, hiện có ${chosen.available}).`
        );
      }

      rows.push({
        topic_id: chosen.id,
        topic_name: chosen.name,
        difficulty_level: lvl,
        question_type: "ANY",
        question_count: need,
        available_approved: chosen.available,
        missing,
        points_per_question: ptsPerQ,
        total_points: Number((need * ptsPerQ).toFixed(2)),
      });
    }

    // Adjust last row points so sum equals totalPts exactly
    if (rows.length > 0) {
      const currentSum = rows.reduce((s, r) => s + r.total_points, 0);
      const diff = Number((totalPts - currentSum).toFixed(2));
      if (Math.abs(diff) > 0.001) {
        const last = rows[rows.length - 1];
        const adjustedTotal = Number((last.total_points + diff).toFixed(2));
        last.total_points = adjustedTotal;
        last.points_per_question = Number(
          (adjustedTotal / last.question_count).toFixed(2)
        );
      }
    }

    let savedBlueprintId: string | undefined;
    if (input.save_as_draft && rows.every((r) => Boolean(r.topic_id))) {
      const code = `AI-MT-${Date.now().toString().slice(-5)}`;
      const created = await createBlueprint(actor, {
        code,
        title: input.title?.trim() || `Ma trận AI – ${cls.name} (${subject.name})`,
        department_id: input.department_id,
        class_id: cls.id,
        subject_id: subject.id,
        exam_type: input.exam_type ?? "MIDTERM",
        total_points: totalPts,
        duration_minutes: duration,
        items: rows.map((r) => ({
          topic_id: r.topic_id,
          difficulty_level: r.difficulty_level,
          question_type: r.question_type,
          question_count: r.question_count,
          points_per_question: r.points_per_question,
        })),
      });
      savedBlueprintId = created.id;
    }

    return {
      jobId: execution.job.id,
      className: cls.name,
      subjectName: subject.name,
      totalQuestions: totalQ,
      totalPoints: totalPts,
      durationMinutes: duration,
      totalApprovedAvailable: approvedPool.length,
      rows,
      warnings,
      savedBlueprintId,
      disclaimer: AI_DISCLAIMER,
    };
  }

  /**
   * Builds a multi-variant Exam (A/B/C/D or 001..004) strictly from APPROVED questions
   * by delegating to ExamGeneratorService, guaranteeing immutable FrozenQuestionSnapshots.
   */
  static async buildSmartExam(
    actor: ActorContext | null,
    input: {
      department_id?: string;
      class_id: string;
      subject_id: string;
      title: string;
      exam_type?: ExamType;
      duration_minutes: number;
      total_points: number;
      question_count: number;
      variant_count: number;
      blueprint_id?: string;
      shuffle_questions?: boolean;
      shuffle_options?: boolean;
      providerOverride?: ILlmProvider;
    }
  ) {
    const variantCount = Math.min(Math.max(Math.floor(input.variant_count || 1), 1), 4);
    const questionCount = Math.max(Math.floor(input.question_count || 1), 1);

    const execution = await AiCoreOrchestrator.execute<string>({
      actor,
      agentCode: "EXAM_BUILDER",
      taskType: "BUILD_EXAM",
      requiredPermission: "CREATE",
      scope: { classId: input.class_id, subjectId: input.subject_id },
      taskInstruction: `Tạo đề thi "${input.title}" gồm ${variantCount} mã đề từ kho câu hỏi đã phê duyệt.`,
      userInput: `Tạo đề thi ${input.title} (${questionCount} câu, ${variantCount} mã đề)`,
      writeActionLabel: `Tạo đề thi AI (${variantCount} mã đề, Snapshot bất biến)`,
      providerOverride:
        input.providerOverride ?? {
          name: "EXAM_BUILDER_ENGINE",
          async generate() {
            return {
              provider: "EXAM_BUILDER_ENGINE",
              model: "ql01-approved-only-v1",
              text: "OK",
              inputTokens: 45,
              outputTokens: 20,
              latencyMs: 3,
            };
          },
        },
    });

    // Delegate strictly to ExamGeneratorService -> enforces INV-01 (APPROVED only) & Frozen Snapshot
    const generator = new ExamGeneratorService();
    let selectionMode: "AUTO" | "MANUAL" = "AUTO";
    let manualQuestionIds: string[] = [];

    if (!input.blueprint_id) {
      const bank = await questionsRepo.loadBankSnapshot();
      const versionSet = new Set(bank.versions.map((v) => v.id));
      const approvedPool = bank.questions.filter(
        (q) =>
          q.status === "APPROVED" &&
          Boolean(q.approved_version_id) &&
          versionSet.has(q.approved_version_id) &&
          q.class_id === input.class_id &&
          q.subject_id === input.subject_id
      );

      if (approvedPool.length < questionCount) {
        throw new BusinessRuleError(
          `Kho câu hỏi đã phê duyệt không đủ để tạo đề (cần ${questionCount} câu, hiện có ${approvedPool.length} câu đã duyệt).`,
          "INSUFFICIENT_APPROVED_QUESTIONS"
        );
      }

      selectionMode = "MANUAL";
      manualQuestionIds = approvedPool.slice(0, questionCount).map((q) => q.id);
    }

    const exam = await generator.generate(actor, {
      title: input.title,
      department_id: input.department_id,
      class_id: input.class_id,
      subject_id: input.subject_id,
      blueprint_id: input.blueprint_id ?? "",
      exam_type: input.exam_type ?? "MIDTERM",
      duration_minutes: input.duration_minutes,
      total_points: input.total_points,
      selection_mode: selectionMode,
      selected_question_ids: manualQuestionIds,
      variant_count: variantCount,
      shuffle_questions: input.shuffle_questions ?? true,
      shuffle_options: input.shuffle_options ?? true,
      avoid_recent_reuse: true,
    });

    // Verify equivalence across all generated variants (A/B/C/D)
    const variantLabels = ["Đề A", "Đề B", "Đề C", "Đề D"];
    const equivalenceReport = exam.versions.map((v, idx) => {
      const sumPts = Number(
        v.questions.reduce((s, q) => s + q.points, 0).toFixed(2)
      );
      const uniqueIds = new Set(v.questions.map((q) => q.source_question_id));
      return {
        versionId: v.id,
        examCode: v.exam_code,
        variantLabel: variantLabels[idx] ?? `Đề ${idx + 1}`,
        questionCount: v.questions.length,
        totalPoints: sumPts,
        hasDuplicateQuestions: uniqueIds.size !== v.questions.length,
        allSnapshotsFrozen: v.questions.every((q) => Boolean(q.snapshot.stem_html)),
      };
    });

    if (equivalenceReport.some((r) => r.hasDuplicateQuestions)) {
      throw new BusinessRuleError(
        "Phát hiện câu hỏi trùng trong cùng một mã đề.",
        "DUPLICATE_QUESTION_IN_VARIANT"
      );
    }

    return {
      jobId: execution.job.id,
      exam,
      equivalenceReport,
      disclaimer: AI_DISCLAIMER,
    };
  }
}
