import { logAudit } from "@/lib/audit/logger";
import { curriculumRepo } from "@/lib/db/curriculum-repositories";
import { assertPermission } from "@/lib/rbac/authorization";
import { departmentClassService } from "@/modules/classes/application/department-class-service";
import {
  createLessonSchema,
  createSchoolYearSchema,
  createTermSchema,
  createTopicSchema,
} from "@/lib/validators/phase3";
import type { ActorContext } from "@/types/domain";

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

