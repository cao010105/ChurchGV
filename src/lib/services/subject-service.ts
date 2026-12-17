import { logAudit } from "@/lib/audit/logger";
import {
  FIXED_SYSTEM_SUBJECTS,
  getFixedSystemSubjects,
} from "@/lib/constants/subjects";
import { getTableStore } from "@/lib/db";
import { subjectsRepo } from "@/lib/db/repositories";
import {
  assertPermission,
  AuthorizationError,
} from "@/lib/rbac/authorization";
import {
  createSubjectSchema,
  updateSubjectSchema,
} from "@/lib/validators/phase1";
import type { ActorContext, SubjectRecord } from "@/types/domain";

/**
 * Ensures the 2 fixed system subjects (GIAO_LY, KINH_THANH) exist in the underlying
 * Subjects sheet/store so foreign-key lookups (findById, reports, approvals) always succeed.
 */
export async function ensureFixedSystemSubjectsInStore(): Promise<SubjectRecord[]> {
  const store = getTableStore();
  const existing = await subjectsRepo.list();
  const byCode = new Map(existing.map((s) => [s.code.toUpperCase(), s]));
  const result: SubjectRecord[] = [];

  for (const fixed of FIXED_SYSTEM_SUBJECTS) {
    const found = byCode.get(fixed.code);
    if (found) {
      result.push({
        ...found,
        code: fixed.code,
        name: fixed.name,
        content_group: fixed.content_group,
        status: "ACTIVE",
      });
    } else {
      await store.insert("Subjects", {
        ...fixed,
      });
      result.push({ ...fixed });
    }
  }
  return result;
}

/**
 * Always returns the exact 2 fixed system subjects (Giáo lý & Kinh Thánh),
 * shared across all Departments and Classes.
 */
export async function listSubjectsForActor(
  actor: ActorContext | null
): Promise<SubjectRecord[]> {
  assertPermission(actor, "subjects", "VIEW");
  try {
    return await ensureFixedSystemSubjectsInStore();
  } catch {
    return getFixedSystemSubjects();
  }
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

