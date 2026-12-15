import { logAudit } from "@/lib/audit/logger";
import { examsRepo } from "@/lib/db/exam-repositories";
import {
  assertPermission,
  AuthorizationError,
} from "@/lib/rbac/authorization";
import { validateExamVersion } from "@/lib/validators/exam-validator";
import type {
  ActorContext,
  FrozenQuestionSnapshot,
} from "@/types/domain";
import { getExamDetailForActor, type ExamDetail } from "./exam-generator-service";

export interface UpdateExamVersionInput {
  exam_version_id: string;
  header_config: {
    diocese_name?: string;
    church_name: string;
    exam_date_label?: string;
    exam_title: string;
    class_name: string;
    subject_name: string;
    duration_minutes: number;
    exam_date: string;
    exam_code: string;
    instructions: string;
    show_student_box: boolean;
  };
  questions: Array<{
    source_question_id: string;
    source_question_version_id: string;
    order_index: number;
    section_title: string;
    points: number;
    snapshot: FrozenQuestionSnapshot;
  }>;
  lock_version?: boolean;
}

export async function saveExamEditorChanges(
  actor: ActorContext | null,
  examId: string,
  input: UpdateExamVersionInput
): Promise<{ exam: ExamDetail; validation: ReturnType<typeof validateExamVersion> }> {
  const active = assertPermission(actor, "exams", "EDIT");

  const exam = await examsRepo.findExamById(examId);
  if (!exam) {
    throw new AuthorizationError("Không tìm thấy đề thi.", 404, "NOT_FOUND");
  }
  const version = await examsRepo.findVersionById(input.exam_version_id);
  if (!version || version.exam_id !== examId) {
    throw new AuthorizationError("Không tìm thấy mã đề cần chỉnh sửa.", 404);
  }
  if (version.is_locked) {
    throw new AuthorizationError(
      "Mã đề này đã được khóa (LOCKED), không thể chỉnh sửa trực tiếp.",
      400,
      "EXAM_LOCKED"
    );
  }

  // Re-index cleanly 1..N
  const normalizedQuestions = input.questions.map((q, idx) => ({
    exam_version_id: version.id,
    source_question_id: q.source_question_id,
    source_question_version_id: q.source_question_version_id,
    order_index: idx + 1,
    section_title: q.section_title || "PHẦN BÀI LÀM",
    points: q.points,
    question_snapshot_json: JSON.stringify(q.snapshot),
  }));

  const savedQs = await examsRepo.replaceExamQuestions(
    version.id,
    normalizedQuestions
  );

  const updatedVersion = (await examsRepo.updateVersion(version.id, {
    header_config_json: JSON.stringify(input.header_config),
    is_locked: Boolean(input.lock_version),
  }))!;

  const validation = validateExamVersion(
    exam,
    updatedVersion,
    savedQs.map((eq, idx) => ({
      ...eq,
      snapshot: input.questions[idx].snapshot,
    }))
  );

  await examsRepo.updateVersion(version.id, {
    validation_report_json: JSON.stringify(validation),
  });

  if (input.lock_version) {
    if (!validation.valid) {
      await examsRepo.updateVersion(version.id, { is_locked: false });
      throw new AuthorizationError(
        `Không thể khóa đề khi còn ${validation.errorCount} lỗi nội dung: ${validation.issues[0]?.message ?? ""}`,
        400,
        "VALIDATION_FAILED"
      );
    }
    await examsRepo.updateExam(exam.id, {
      status: "LOCKED",
      updated_by: active.user.id,
    });
  } else if (validation.valid && exam.status === "DRAFT") {
    await examsRepo.updateExam(exam.id, {
      status: "VALIDATED",
      updated_by: active.user.id,
    });
  }

  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: input.lock_version ? "EXAM_LOCK" : "EXAM_EDIT",
    entityType: "Exam",
    entityId: exam.id,
    changes: {
      examVersionId: version.id,
      examCode: version.exam_code,
      questionCount: savedQs.length,
      valid: validation.valid,
    },
  });

  const detail = await getExamDetailForActor(active, exam.id);
  return { exam: detail, validation };
}

