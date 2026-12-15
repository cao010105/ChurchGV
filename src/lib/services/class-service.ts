import { logAudit } from "@/lib/audit/logger";
import { classesRepo } from "@/lib/db/repositories";
import {
  assertPermission,
  AuthorizationError,
  canAccessScope,
} from "@/lib/rbac/authorization";
import { createClassSchema, updateClassSchema } from "@/lib/validators/phase1";
import type { ActorContext, ClassRecord } from "@/types/domain";

export async function listClassesForActor(
  actor: ActorContext | null
): Promise<ClassRecord[]> {
  const active = assertPermission(actor, "classes", "VIEW");
  const all = await classesRepo.list();

  if (
    active.roles.includes("SUPER_ADMIN") ||
    active.scopes.some((s) => s.scope_type === "ALL")
  ) {
    return all;
  }

  // Return classes in user's CLASS scope + their parent sectors for hierarchy display
  const allowedClassIds = new Set(
    all
      .filter((c) => canAccessScope(active, { classId: c.id }))
      .map((c) => c.id)
  );
  const parentSectorIds = new Set(
    all
      .filter((c) => allowedClassIds.has(c.id) && c.parent_id)
      .map((c) => c.parent_id)
  );

  return all.filter(
    (c) =>
      allowedClassIds.has(c.id) ||
      parentSectorIds.has(c.id) ||
      (c.parent_id && allowedClassIds.has(c.parent_id))
  );
}

export async function createClass(
  actor: ActorContext | null,
  rawInput: unknown
): Promise<ClassRecord> {
  const active = assertPermission(actor, "classes", "CREATE");
  const input = createClassSchema.parse(rawInput);

  const created = await classesRepo.create({
    code: input.code,
    name: input.name,
    node_type: input.node_type,
    parent_id: input.parent_id,
    description: input.description,
    sort_order: input.sort_order,
    created_by: active.user.id,
  });

  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: input.node_type === "SECTOR" ? "SECTOR_CREATE" : "CLASS_CREATE",
    entityType: "Class",
    entityId: created.id,
    changes: { code: created.code, name: created.name, node_type: created.node_type, parent_id: created.parent_id },
  });

  return created;
}

export async function updateClass(
  actor: ActorContext | null,
  classId: string,
  rawInput: unknown
): Promise<ClassRecord> {
  const active = assertPermission(actor, "classes", "EDIT");
  const input = updateClassSchema.parse(rawInput);

  const existing = await classesRepo.findById(classId);
  if (!existing) {
    throw new AuthorizationError("Không tìm thấy ngành/lớp.", 404, "NOT_FOUND");
  }

  if (input.status === "ARCHIVED") {
    assertPermission(active, "classes", "DELETE");
  }
  if (existing.status === "ARCHIVED" && input.status === "ACTIVE") {
    assertPermission(active, "classes", "RESTORE");
  }

  const updated = await classesRepo.update(classId, {
    ...input,
    updated_by: active.user.id,
  });

  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "CLASS_UPDATE",
    entityType: "Class",
    entityId: classId,
    changes: input,
  });

  return updated!;
}

