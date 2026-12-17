import { logAudit } from "@/lib/audit/logger";
import { rbacRepo, usersRepo } from "@/lib/db/repositories";
import {
  assertActiveActor,
  assertPermission,
  AuthorizationError,
} from "@/lib/rbac/authorization";
import {
  createUserSchema,
  updateOwnProfileSchema,
  updateUserAdminSchema,
} from "@/lib/validators/phase1";
import type { ActorContext, RoleCode, UserRecord, UserScopeRecord } from "@/types/domain";

const APPROVER_ROLES: RoleCode[] = [
  "SUPER_ADMIN",
  "EDUCATION_ADMIN",
  "PRIEST_APPROVER",
  "SENIOR_LEADER_APPROVER",
];

function hasApproverRole(roles: RoleCode[]): boolean {
  return roles.some((r) => APPROVER_ROLES.includes(r));
}

export interface UserWithAccess extends UserRecord {
  roles: RoleCode[];
  scopes: UserScopeRecord[];
}

export async function listUsersWithAccess(
  actor: ActorContext | null
): Promise<UserWithAccess[]> {
  assertPermission(actor, "users", "VIEW");

  const [users, rbac] = await Promise.all([
    usersRepo.list(),
    rbacRepo.loadRbacSnapshot(),
  ]);
  const roleById = new Map(rbac.roles.map((r) => [r.id, r]));

  return users.map((user) => {
    const roles = rbac.userRoles
      .filter((ur) => ur.user_id === user.id)
      .map((ur) => roleById.get(ur.role_id)?.code)
      .filter((c): c is RoleCode => Boolean(c));
    const scopes = rbac.userScopes.filter((s) => s.user_id === user.id);
    return { ...user, roles, scopes };
  });
}

export async function createUserByAdmin(
  actor: ActorContext | null,
  rawInput: unknown
): Promise<UserWithAccess> {
  const active = assertPermission(actor, "users", "CREATE");
  const input = createUserSchema.parse(rawInput);

  // Only SUPER_ADMIN can assign SUPER_ADMIN role
  if (
    input.roles.includes("SUPER_ADMIN") &&
    !active.roles.includes("SUPER_ADMIN")
  ) {
    throw new AuthorizationError(
      "Chỉ Super Admin mới có quyền cấp vai trò Super Admin.",
      403,
      "ROLE_ESCALATION_FORBIDDEN"
    );
  }

  const user = await usersRepo.create({
    email: input.email,
    full_name: input.full_name,
    phone: input.phone,
    status: input.status,
    created_by: active.user.id,
  });

  await rbacRepo.setUserRoles(user.id, input.roles, active.user.id);
  const canApproveDefault = hasApproverRole(input.roles);
  const scopes =
    input.scopes.length > 0
      ? input.scopes
      : [
          {
            scope_type: "ALL" as const,
            scope_id: "*",
            can_approve: canApproveDefault,
          },
        ];
  await rbacRepo.setUserScopes(user.id, scopes, active.user.id);

  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "USER_CREATE",
    entityType: "User",
    entityId: user.id,
    changes: { email: user.email, roles: input.roles, status: input.status },
  });

  const all = await listUsersWithAccess(active);
  return all.find((u) => u.id === user.id)!;
}

export async function updateUserByAdmin(
  actor: ActorContext | null,
  targetUserId: string,
  rawInput: unknown
): Promise<UserWithAccess> {
  const active = assertPermission(actor, "users", "EDIT");
  const input = updateUserAdminSchema.parse(rawInput);

  const target = await usersRepo.findById(targetUserId);
  if (!target) {
    throw new AuthorizationError("Không tìm thấy tài khoản.", 404, "NOT_FOUND");
  }

  if (
    input.roles?.includes("SUPER_ADMIN") &&
    !active.roles.includes("SUPER_ADMIN")
  ) {
    throw new AuthorizationError(
      "Chỉ Super Admin mới có quyền gán vai trò Super Admin.",
      403,
      "ROLE_ESCALATION_FORBIDDEN"
    );
  }

  // Protect the last active SUPER_ADMIN from being locked or demoted
  const allUsers = await listUsersWithAccess(active);
  const activeSuperAdmins = allUsers.filter(
    (u) => u.status === "ACTIVE" && u.roles.includes("SUPER_ADMIN")
  );
  const targetIsSuperAdmin = activeSuperAdmins.some((u) => u.id === targetUserId);
  if (targetIsSuperAdmin && activeSuperAdmins.length <= 1) {
    const removingRole =
      input.roles !== undefined && !input.roles.includes("SUPER_ADMIN");
    const deactivating =
      input.status !== undefined && input.status !== "ACTIVE";
    if (removingRole || deactivating) {
      throw new AuthorizationError(
        "Không thể khóa hoặc gỡ quyền của Super Admin hoạt động cuối cùng.",
        400,
        "LAST_SUPER_ADMIN_PROTECTED"
      );
    }
  }

  await usersRepo.update(targetUserId, {
    full_name: input.full_name,
    phone: input.phone,
    status: input.status,
    updated_by: active.user.id,
  });

  if (input.roles) {
    await rbacRepo.setUserRoles(targetUserId, input.roles, active.user.id);
  }
  if (input.scopes) {
    await rbacRepo.setUserScopes(targetUserId, input.scopes, active.user.id);
  } else if (input.roles) {
    // Keep can_approve in sync when Admin changes a user's role in /admin UI
    const canApprove = hasApproverRole(input.roles);
    const existingTarget = allUsers.find((u) => u.id === targetUserId);
    const existingScopes = existingTarget?.scopes ?? [];
    const nextScopes =
      existingScopes.length > 0
        ? existingScopes.map((s) => ({
            scope_type: s.scope_type,
            scope_id: s.scope_id,
            can_approve: canApprove,
          }))
        : [
            {
              scope_type: "ALL" as const,
              scope_id: "*",
              can_approve: canApprove,
            },
          ];
    await rbacRepo.setUserScopes(targetUserId, nextScopes, active.user.id);
  }

  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "USER_UPDATE",
    entityType: "User",
    entityId: targetUserId,
    changes: input,
  });

  const refreshed = await listUsersWithAccess(active);
  return refreshed.find((u) => u.id === targetUserId)!;
}

export async function updateOwnProfile(
  actor: ActorContext | null,
  rawInput: unknown
): Promise<UserRecord> {
  const active = assertActiveActor(actor);
  const input = updateOwnProfileSchema.parse(rawInput);

  const updated = await usersRepo.update(active.user.id, {
    full_name: input.full_name,
    phone: input.phone,
    updated_by: active.user.id,
  });

  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "PROFILE_UPDATE",
    entityType: "User",
    entityId: active.user.id,
    changes: { full_name: input.full_name, phone: input.phone },
  });

  return updated!;
}

