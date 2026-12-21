import { logAudit } from "@/lib/audit/logger";
import { blueprintsRepo, curriculumRepo } from "@/lib/db/curriculum-repositories";
import { examsRepo } from "@/lib/db/exam-repositories";
import { questionsRepo } from "@/lib/db/question-repositories";
import { classesRepo, subjectsRepo } from "@/lib/db/repositories";
import { DIFFICULTY_LABELS } from "@/lib/question-labels";
import { formatQuestionTypeLabel } from "@/lib/ui/labels";
import {
  getQuestionGroupLabelFromType,
  matchesBlueprintItemType,
} from "@/lib/question-groups";
import {
  assertPermission,
  AuthorizationError,
} from "@/lib/rbac/authorization";
import { createBlueprintSchema } from "@/lib/validators/phase3";
import { departmentClassService } from "@/modules/classes/application/department-class-service";
import type {
  ActorContext,
  DifficultyLevel,
  ExamBlueprintItemRecord,
  ExamBlueprintRecord,
  QuestionRecord,
  QuestionType,
} from "@/types/domain";

export interface BlueprintCellCheck {
  itemId: string;
  topicId: string;
  topicName: string;
  difficultyLevel: DifficultyLevel;
  questionType: QuestionType | "ANY";
  required: number;
  availableApproved: number;
  missing: number;
  points: number;
}

export interface BlueprintValidationReport {
  valid: boolean;
  totalQuestions: number;
  calculatedPoints: number;
  targetPoints: number;
  errors: string[];
  warnings: string[];
  difficultyRatios: Record<DifficultyLevel, { count: number; percent: number }>;
  cells: BlueprintCellCheck[];
}

export interface BlueprintWithDetails extends ExamBlueprintRecord {
  class_name: string;
  subject_name: string;
  items: ExamBlueprintItemRecord[];
  validation: BlueprintValidationReport;
}

/**
 * Pure domain evaluator for a Blueprint Matrix against official APPROVED questions.
 * Reusable in batch list operations with ZERO N+1 queries.
 */
export function evaluateBlueprintMatrix(
  blueprint: ExamBlueprintRecord,
  items: readonly ExamBlueprintItemRecord[],
  approvedQuestions: readonly QuestionRecord[],
  topicMap: ReadonlyMap<string, string>
): BlueprintValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];

  if (items.length === 0) {
    errors.push("Ma trận chưa có dòng cấu hình câu hỏi nào.");
  }

  const totalQuestions = items.reduce((sum, i) => sum + i.question_count, 0);
  const calculatedPoints = Number(
    items
      .reduce((sum, i) => sum + i.question_count * i.points_per_question, 0)
      .toFixed(2)
  );

  if (totalQuestions <= 0) {
    errors.push("Tổng số câu hỏi của ma trận phải lớn hơn 0.");
  }

  if (Math.abs(calculatedPoints - blueprint.total_points) > 0.01) {
    errors.push(
      `Tổng điểm ma trận (${calculatedPoints}đ) không khớp tổng điểm cấu hình (${blueprint.total_points}đ).`
    );
  }

  const difficultyCounts: Record<DifficultyLevel, number> = {
    REMEMBER: 0,
    UNDERSTAND: 0,
    APPLY: 0,
    ANALYZE: 0,
  };

  const cells: BlueprintCellCheck[] = items.map((item) => {
    difficultyCounts[item.difficulty_level] += item.question_count;
    const isGroupMatrix = !item.topic_id;
    const topicName = isGroupMatrix
      ? getQuestionGroupLabelFromType(item.question_type)
      : (topicMap.get(item.topic_id) ?? item.topic_id);

    const available = approvedQuestions.filter((q) => {
      if (q.class_id !== blueprint.class_id) return false;
      if (q.subject_id !== blueprint.subject_id) return false;
      if (!isGroupMatrix) {
        if (q.topic_id !== item.topic_id) return false;
        if (q.difficulty_level !== item.difficulty_level) return false;
      }
      if (!matchesBlueprintItemType(q.question_type, item.question_type, isGroupMatrix)) {
        return false;
      }
      return true;
    }).length;

    const missing = Math.max(0, item.question_count - available);
    const diffLabel = DIFFICULTY_LABELS[item.difficulty_level] ?? item.difficulty_level;
    const typeLabel = isGroupMatrix
      ? getQuestionGroupLabelFromType(item.question_type)
      : formatQuestionTypeLabel(item.question_type);
    if (available === 0) {
      errors.push(
        isGroupMatrix
          ? `Loại câu "${typeLabel}" chưa có câu hỏi nào được phê duyệt trong Lớp/Môn này.`
          : `Chủ đề "${topicName}" (${diffLabel} – ${typeLabel}) chưa có câu hỏi nào được phê duyệt.`
      );
    } else if (missing > 0) {
      errors.push(
        isGroupMatrix
          ? `Loại câu "${typeLabel}" thiếu ${missing} câu hỏi đã duyệt (cần ${item.question_count}, hiện có ${available}).`
          : `Chủ đề "${topicName}" (${diffLabel} – ${typeLabel}) thiếu ${missing} câu hỏi đã duyệt (cần ${item.question_count}, hiện có ${available}).`
      );
    }

    return {
      itemId: item.id,
      topicId: item.topic_id,
      topicName,
      difficultyLevel: item.difficulty_level,
      questionType: item.question_type,
      required: item.question_count,
      availableApproved: available,
      missing,
      points: Number((item.question_count * item.points_per_question).toFixed(2)),
    };
  });

  const pct = (count: number) =>
    totalQuestions > 0 ? Math.round((count / totalQuestions) * 100) : 0;

  if (difficultyCounts.REMEMBER === totalQuestions && totalQuestions >= 5) {
    warnings.push(
      "100% câu hỏi ở mức Nhận biết – nên cân nhắc thêm Thông hiểu/Vận dụng."
    );
  }

  return {
    valid: errors.length === 0,
    totalQuestions,
    calculatedPoints,
    targetPoints: blueprint.total_points,
    errors,
    warnings,
    difficultyRatios: {
      REMEMBER: { count: difficultyCounts.REMEMBER, percent: pct(difficultyCounts.REMEMBER) },
      UNDERSTAND: { count: difficultyCounts.UNDERSTAND, percent: pct(difficultyCounts.UNDERSTAND) },
      APPLY: { count: difficultyCounts.APPLY, percent: pct(difficultyCounts.APPLY) },
      ANALYZE: { count: difficultyCounts.ANALYZE, percent: pct(difficultyCounts.ANALYZE) },
    },
    cells,
  };
}

export async function validateBlueprintById(
  actor: ActorContext | null,
  blueprintId: string
): Promise<BlueprintValidationReport> {
  assertPermission(actor, "blueprints", "VIEW");

  const blueprint = await blueprintsRepo.findById(blueprintId);
  if (!blueprint) {
    throw new AuthorizationError("Không tìm thấy ma trận đề thi.", 404, "NOT_FOUND");
  }

  const [items, approvedQuestions, topics] = await Promise.all([
    blueprintsRepo.listItemsByBlueprint(blueprintId),
    questionsRepo.listApprovedQuestions(),
    curriculumRepo.listTopics(),
  ]);

  return evaluateBlueprintMatrix(
    blueprint,
    items,
    approvedQuestions,
    new Map(topics.map((t) => [t.id, t.name]))
  );
}

/** Zero N+1: batch-loads approved questions & topics once for all blueprints. */
export async function listBlueprintsWithDetails(
  actor: ActorContext | null
): Promise<BlueprintWithDetails[]> {
  assertPermission(actor, "blueprints", "VIEW");

  const [blueprints, allItems, classes, subjects, approvedQuestions, topics] =
    await Promise.all([
      blueprintsRepo.listBlueprints(),
      blueprintsRepo.listAllItems(),
      classesRepo.list(),
      subjectsRepo.list(),
      questionsRepo.listApprovedQuestions(),
      curriculumRepo.listTopics(),
    ]);

  const classMap = new Map(classes.map((c) => [c.id, c.name]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s.name]));
  const topicMap = new Map(topics.map((t) => [t.id, t.name]));

  return blueprints.map((bp) => {
    const items = allItems.filter((i) => i.blueprint_id === bp.id);
    return {
      ...bp,
      class_name: classMap.get(bp.class_id) ?? bp.class_id,
      subject_name: subjectMap.get(bp.subject_id) ?? bp.subject_id,
      items,
      validation: evaluateBlueprintMatrix(bp, items, approvedQuestions, topicMap),
    };
  });
}

export async function createBlueprint(
  actor: ActorContext | null,
  rawInput: unknown
): Promise<BlueprintWithDetails> {
  const active = assertPermission(actor, "blueprints", "CREATE");
  const input = createBlueprintSchema.parse(rawInput);

  await departmentClassService.assertValidDepartmentClass(active, {
    departmentId: input.department_id,
    classId: input.class_id,
  });

  const totalQuestions = input.items.reduce((s, i) => s + i.question_count, 0);

  const blueprint = await blueprintsRepo.createBlueprint({
    code: input.code,
    title: input.title,
    class_id: input.class_id,
    subject_id: input.subject_id,
    school_year_id: input.school_year_id,
    term_id: input.term_id,
    exam_type: input.exam_type,
    total_questions: totalQuestions,
    total_points: input.total_points,
    duration_minutes: input.duration_minutes,
    outline_summary_json: JSON.stringify({ notes: input.outline_notes }),
    created_by: active.user.id,
  });

  await blueprintsRepo.replaceBlueprintItems(blueprint.id, input.items);

  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "BLUEPRINT_CREATE",
    entityType: "ExamBlueprint",
    entityId: blueprint.id,
    changes: {
      code: blueprint.code,
      totalQuestions,
      totalPoints: blueprint.total_points,
    },
  });

  const all = await listBlueprintsWithDetails(active);
  return all.find((b) => b.id === blueprint.id)!;
}

/**
 * Confirms a blueprint as VALIDATED only if all mandatory matrix conditions pass.
 */
export async function confirmBlueprint(
  actor: ActorContext | null,
  blueprintId: string
): Promise<{ blueprint: ExamBlueprintRecord; validation: BlueprintValidationReport }> {
  const active = assertPermission(actor, "blueprints", "EDIT");
  const validation = await validateBlueprintById(active, blueprintId);

  if (!validation.valid) {
    throw new AuthorizationError(
      `Không thể xác nhận ma trận vì còn lỗi: ${validation.errors[0]}`,
      400,
      "BLUEPRINT_INVALID"
    );
  }

  const updated = await blueprintsRepo.updateStatus(
    blueprintId,
    "VALIDATED",
    active.user.id
  );

  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "BLUEPRINT_VALIDATE",
    entityType: "ExamBlueprint",
    entityId: blueprintId,
    changes: {
      totalQuestions: validation.totalQuestions,
      totalPoints: validation.calculatedPoints,
    },
  });

  return { blueprint: updated!, validation };
}

export async function updateBlueprint(
  actor: ActorContext | null,
  blueprintId: string,
  rawInput: unknown
): Promise<BlueprintWithDetails> {
  const active = assertPermission(actor, "blueprints", "EDIT");
  const existing = await blueprintsRepo.findById(blueprintId);
  if (!existing) {
    throw new AuthorizationError("Không tìm thấy ma trận đề thi.", 404, "NOT_FOUND");
  }

  const input = createBlueprintSchema.parse(rawInput);

  await departmentClassService.assertValidDepartmentClass(active, {
    departmentId: input.department_id,
    classId: input.class_id,
  });

  const totalQuestions = input.items.reduce((s, i) => s + i.question_count, 0);

  await blueprintsRepo.updateBlueprint(blueprintId, {
    code: input.code,
    title: input.title,
    class_id: input.class_id,
    subject_id: input.subject_id,
    school_year_id: input.school_year_id,
    term_id: input.term_id,
    exam_type: input.exam_type,
    total_questions: totalQuestions,
    total_points: input.total_points,
    duration_minutes: input.duration_minutes,
    outline_summary_json: JSON.stringify({ notes: input.outline_notes }),
    updated_by: active.user.id,
  });

  await blueprintsRepo.replaceBlueprintItems(blueprintId, input.items);

  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "BLUEPRINT_UPDATE",
    entityType: "ExamBlueprint",
    entityId: blueprintId,
    changes: {
      code: input.code.trim().toUpperCase(),
      title: input.title.trim(),
      totalQuestions,
      totalPoints: input.total_points,
    },
  });

  const all = await listBlueprintsWithDetails(active);
  return all.find((b) => b.id === blueprintId)!;
}

export async function deleteBlueprint(
  actor: ActorContext | null,
  blueprintId: string
): Promise<void> {
  const active = assertPermission(actor, "blueprints", "DELETE");
  const existing = await blueprintsRepo.findById(blueprintId);
  if (!existing) {
    throw new AuthorizationError("Không tìm thấy ma trận đề thi.", 404, "NOT_FOUND");
  }

  const exams = await examsRepo.listExams();
  if (exams.some((e) => e.blueprint_id === blueprintId)) {
    throw new AuthorizationError(
      "Không thể xóa ma trận vì đã có đề thi được tạo từ ma trận này.",
      400,
      "BLUEPRINT_IN_USE"
    );
  }

  await blueprintsRepo.deleteBlueprint(blueprintId);

  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "BLUEPRINT_DELETE",
    entityType: "ExamBlueprint",
    entityId: blueprintId,
    changes: {
      code: existing.code,
      title: existing.title,
    },
  });
}

