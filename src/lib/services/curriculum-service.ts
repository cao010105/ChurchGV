import { logAudit } from "@/lib/audit/logger";
import {
  blueprintsRepo,
  curriculumRepo,
} from "@/lib/db/curriculum-repositories";
import { questionsRepo } from "@/lib/db/question-repositories";
import { assertPermission } from "@/lib/rbac/authorization";
import { departmentClassService } from "@/modules/classes/application/department-class-service";
import {
  createLessonSchema,
  createSchoolYearSchema,
  createTermPairSchema,
  createTermSchema,
  createTopicSchema,
} from "@/lib/validators/phase3";
import type { ActorContext } from "@/types/domain";

/** Adds N days to an ISO YYYY-MM-DD date string safely in UTC. */
export function addDaysIsoDate(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + days));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export async function getCurriculumData(actor: ActorContext | null) {
  assertPermission(actor, "curriculum", "VIEW");
  const [schoolYears, terms, lessons, topics] = await Promise.all([
    curriculumRepo.listSchoolYears(),
    curriculumRepo.listTerms(),
    curriculumRepo.listLessons(),
    curriculumRepo.listTopics(),
  ]);
  return { schoolYears, terms, lessons, topics };
}

export async function createSchoolYear(
  actor: ActorContext | null,
  rawInput: unknown
) {
  const active = assertPermission(actor, "curriculum", "CREATE");
  const input = createSchoolYearSchema.parse(rawInput);
  const created = await curriculumRepo.createSchoolYear({
    ...input,
    created_by: active.user.id,
  });
  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "SCHOOL_YEAR_CREATE",
    entityType: "SchoolYear",
    entityId: created.id,
    changes: { code: created.code, name: created.name },
  });
  return created;
}

export async function createTerm(actor: ActorContext | null, rawInput: unknown) {
  const active = assertPermission(actor, "curriculum", "CREATE");
  const input = createTermSchema.parse(rawInput);
  const created = await curriculumRepo.createTerm({
    ...input,
    created_by: active.user.id,
  });
  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "TERM_CREATE",
    entityType: "Term",
    entityId: created.id,
    changes: { school_year_id: created.school_year_id, name: created.name },
  });
  return created;
}

export async function createLesson(
  actor: ActorContext | null,
  rawInput: unknown
) {
  const active = assertPermission(actor, "curriculum", "CREATE");
  const input = createLessonSchema.parse(rawInput);

  await departmentClassService.assertValidDepartmentClass(active, {
    departmentId: input.department_id,
    classId: input.class_id,
  });

  const created = await curriculumRepo.createLesson({
    ...input,
    created_by: active.user.id,
  });
  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "LESSON_CREATE",
    entityType: "Lesson",
    entityId: created.id,
    changes: { title: created.title, subject_id: created.subject_id },
  });
  return created;
}

export async function createTopic(actor: ActorContext | null, rawInput: unknown) {
  const active = assertPermission(actor, "curriculum", "CREATE");
  const input = createTopicSchema.parse(rawInput);
  const created = await curriculumRepo.createTopic({
    ...input,
    created_by: active.user.id,
  });
  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "TOPIC_CREATE",
    entityType: "Topic",
    entityId: created.id,
    changes: { code: created.code, name: created.name },
  });
  return created;
}

/**
 * Creates Term 1 with user-specified dates, then automatically creates Term 2
 * starting on the very next day through the School Year's end_date.
 */
export async function createYearTermsPair(
  actor: ActorContext | null,
  rawInput: unknown
) {
  const active = assertPermission(actor, "curriculum", "CREATE");
  const input = createTermPairSchema.parse(rawInput);

  const years = await curriculumRepo.listSchoolYears();
  const year = years.find((y) => y.id === input.school_year_id);
  if (!year) {
    throw new Error("Không tìm thấy năm học tương ứng.");
  }

  if (input.term1_start_date < year.start_date) {
    throw new Error(
      `Ngày bắt đầu Học kỳ 1 (${input.term1_start_date}) không được trước ngày bắt đầu năm học (${year.start_date}).`
    );
  }
  if (input.term1_end_date < input.term1_start_date) {
    throw new Error(
      "Ngày kết thúc Học kỳ 1 phải sau hoặc bằng ngày bắt đầu Học kỳ 1."
    );
  }
  if (input.term1_end_date >= year.end_date) {
    throw new Error(
      `Ngày kết thúc Học kỳ 1 phải trước ngày kết thúc năm học (${year.end_date}) để Học kỳ 2 có thể nối tiếp.`
    );
  }

  const term2StartDate = addDaysIsoDate(input.term1_end_date, 1);

  const term1 = await curriculumRepo.createTerm({
    school_year_id: year.id,
    name: input.term1_name,
    start_date: input.term1_start_date,
    end_date: input.term1_end_date,
    created_by: active.user.id,
  });

  const term2 = await curriculumRepo.createTerm({
    school_year_id: year.id,
    name: input.term2_name,
    start_date: term2StartDate,
    end_date: year.end_date,
    created_by: active.user.id,
  });

  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "TERM_CREATE",
    entityType: "Term",
    entityId: term1.id,
    changes: {
      school_year_id: year.id,
      term1: `${term1.name} (${term1.start_date} -> ${term1.end_date})`,
      term2: `${term2.name} (${term2.start_date} -> ${term2.end_date})`,
    },
  });

  return { term1, term2 };
}

export async function updateSchoolYear(
  actor: ActorContext | null,
  id: string,
  rawInput: unknown
) {
  const active = assertPermission(actor, "curriculum", "EDIT");
  const input = createSchoolYearSchema.parse(rawInput);
  if (input.end_date <= input.start_date) {
    throw new Error("Ngày kết thúc năm học phải sau ngày bắt đầu.");
  }
  const updated = await curriculumRepo.updateSchoolYear(id, input);
  if (!updated) throw new Error("Không tìm thấy năm học cần cập nhật.");
  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "SCHOOL_YEAR_UPDATE",
    entityType: "SchoolYear",
    entityId: updated.id,
    changes: { code: updated.code, name: updated.name },
  });
  return updated;
}

export async function deleteSchoolYear(
  actor: ActorContext | null,
  id: string
) {
  const active = assertPermission(actor, "curriculum", "DELETE");
  const terms = await curriculumRepo.listTerms();
  if (terms.some((t) => t.school_year_id === id)) {
    throw new Error(
      "Không thể xóa năm học đang có học kỳ trực thuộc. Vui lòng xóa các học kỳ của năm học này trước."
    );
  }
  const ok = await curriculumRepo.deleteSchoolYear(id);
  if (!ok) throw new Error("Không tìm thấy năm học cần xóa.");
  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "SCHOOL_YEAR_DELETE",
    entityType: "SchoolYear",
    entityId: id,
  });
  return { deleted: true };
}

export async function updateTerm(
  actor: ActorContext | null,
  id: string,
  rawInput: unknown
) {
  const active = assertPermission(actor, "curriculum", "EDIT");
  const input = createTermSchema.parse(rawInput);
  if (input.end_date < input.start_date) {
    throw new Error("Ngày kết thúc học kỳ phải sau hoặc bằng ngày bắt đầu.");
  }
  const updated = await curriculumRepo.updateTerm(id, input);
  if (!updated) throw new Error("Không tìm thấy học kỳ cần cập nhật.");
  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "TERM_UPDATE",
    entityType: "Term",
    entityId: updated.id,
    changes: { name: updated.name, start_date: updated.start_date, end_date: updated.end_date },
  });
  return updated;
}

export async function deleteTerm(actor: ActorContext | null, id: string) {
  const active = assertPermission(actor, "curriculum", "DELETE");
  const ok = await curriculumRepo.deleteTerm(id);
  if (!ok) throw new Error("Không tìm thấy học kỳ cần xóa.");
  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "TERM_DELETE",
    entityType: "Term",
    entityId: id,
  });
  return { deleted: true };
}

export async function updateLesson(
  actor: ActorContext | null,
  id: string,
  rawInput: unknown
) {
  const active = assertPermission(actor, "curriculum", "EDIT");
  const input = createLessonSchema.parse(rawInput);

  await departmentClassService.assertValidDepartmentClass(active, {
    departmentId: input.department_id,
    classId: input.class_id,
  });

  const updated = await curriculumRepo.updateLesson(id, {
    ...input,
    updated_by: active.user.id,
  });
  if (!updated) throw new Error("Không tìm thấy bài học cần cập nhật.");
  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "LESSON_UPDATE",
    entityType: "Lesson",
    entityId: updated.id,
    changes: { title: updated.title, class_id: updated.class_id },
  });
  return updated;
}

export async function deleteLesson(actor: ActorContext | null, id: string) {
  const active = assertPermission(actor, "curriculum", "DELETE");
  const [topics, questions] = await Promise.all([
    curriculumRepo.listTopics(),
    questionsRepo.listQuestions(),
  ]);
  if (topics.some((t) => t.lesson_id === id)) {
    throw new Error(
      "Không thể xóa bài học đang có chủ đề gắn kèm. Vui lòng xóa hoặc chuyển các chủ đề đó trước."
    );
  }
  if (questions.some((q) => q.lesson_id === id)) {
    throw new Error(
      "Không thể xóa bài học đang được sử dụng trong ngân hàng câu hỏi."
    );
  }
  const ok = await curriculumRepo.deleteLesson(id);
  if (!ok) throw new Error("Không tìm thấy bài học cần xóa.");
  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "LESSON_DELETE",
    entityType: "Lesson",
    entityId: id,
  });
  return { deleted: true };
}

export async function updateTopic(
  actor: ActorContext | null,
  id: string,
  rawInput: unknown
) {
  const active = assertPermission(actor, "curriculum", "EDIT");
  const input = createTopicSchema.parse(rawInput);
  const updated = await curriculumRepo.updateTopic(id, {
    ...input,
    updated_by: active.user.id,
  });
  if (!updated) throw new Error("Không tìm thấy chủ đề cần cập nhật.");
  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "TOPIC_UPDATE",
    entityType: "Topic",
    entityId: updated.id,
    changes: { code: updated.code, name: updated.name },
  });
  return updated;
}

export async function deleteTopic(actor: ActorContext | null, id: string) {
  const active = assertPermission(actor, "curriculum", "DELETE");
  const [questions, blueprintItems] = await Promise.all([
    questionsRepo.listQuestions(),
    blueprintsRepo.listAllItems(),
  ]);
  if (questions.some((q) => q.topic_id === id)) {
    throw new Error(
      "Không thể xóa chủ đề đang được sử dụng bởi câu hỏi trong ngân hàng câu hỏi."
    );
  }
  if (blueprintItems.some((item) => item.topic_id === id)) {
    throw new Error(
      "Không thể xóa chủ đề đang được sử dụng trong ma trận đề thi."
    );
  }
  const ok = await curriculumRepo.deleteTopic(id);
  if (!ok) throw new Error("Không tìm thấy chủ đề cần xóa.");
  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "TOPIC_DELETE",
    entityType: "Topic",
    entityId: id,
  });
  return { deleted: true };
}

