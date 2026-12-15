import { logAudit } from "@/lib/audit/logger";
import { subjectsRepo } from "@/lib/db/repositories";
import {
  assertPermission,
  AuthorizationError,
  canAccessScope,
} from "@/lib/rbac/authorization";
import { safeJsonParse } from "@/lib/utils";
import {
  createSubjectSchema,
  updateSubjectSchema,
} from "@/lib/validators/phase1";
import type { ActorContext, SubjectRecord } from "@/types/domain";

export async function listSubjectsForActor(
  actor: ActorContext | null
): Promise<SubjectRecord[]> {
  const active = assertPermission(actor, "subjects", "VIEW");
  const all = await subjectsRepo.list();

  if (
    active.roles.includes("SUPER_ADMIN") ||
    active.scopes.some((s) => s.scope_type === "ALL")
  ) {
    return all;
  }

  return all.filter((sub) => {
    const classIds = safeJsonParse<string[]>(sub.class_ids_json, []);
    if (canAccessScope(active, { subjectId: sub.id, contentGroup: sub.content_group })) {
      return true;
    }
    return classIds.some((cid) => canAccessScope(active, { classId: cid }));
  });
}

export async function createSubject(
  actor: ActorContext | null,
  rawInput: unknown
): Promise<SubjectRecord> {
  const active = assertPermission(actor, "subjects", "CREATE");
  const input = createSubjectSchema.parse(rawInput);

  const created = await subjectsRepo.create({
    code: input.code,
    name: input.name,
    description: input.description,
    class_ids: input.class_ids,
    content_group: input.content_group,
    manager_user_id: input.manager_user_id,
    created_by: active.user.id,
  });

  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "SUBJECT_CREATE",
    entityType: "Subject",
    entityId: created.id,
    changes: {
      code: created.code,
      name: created.name,
      content_group: created.content_group,
      class_ids: input.class_ids,
    },
  });

  return created;
}

export async function updateSubject(
  actor: ActorContext | null,
  subjectId: string,
  rawInput: unknown
): Promise<SubjectRecord> {
  const active = assertPermission(actor, "subjects", "EDIT");
  const input = updateSubjectSchema.parse(rawInput);

  const existing = await subjectsRepo.findById(subjectId);
  if (!existing) {
    throw new AuthorizationError("Không tìm thấy môn học.", 404, "NOT_FOUND");
  }

  const updated = await subjectsRepo.update(subjectId, {
    ...input,
    updated_by: active.user.id,
  });

  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "SUBJECT_UPDATE",
    entityType: "Subject",
    entityId: subjectId,
    changes: input,
  });

  return updated!;
}

