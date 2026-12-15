import { rbacRepo, usersRepo } from "@/lib/db/repositories";
import { AuthorizationError } from "@/shared/domain/errors";
import type {
  ActorContext,
  ContentGroup,
  ModuleCode,
  PermissionAction,
  RoleCode,
} from "@/types/domain";

export { AuthorizationError };

export function permissionKey(module: ModuleCode, action: PermissionAction): string {
  return `${module}:${action.toLowerCase()}`;
}

/**
 * Loads full server-side ActorContext (User + Roles + Atomic Permissions + Data Scopes).
 * Rejects non-ACTIVE accounts immediately so suspended/disabled users lose access on the next request.
 */
export async function loadActorContextByEmail(
  email: string
): Promise<ActorContext | null> {
  const [user, snapshot] = await Promise.all([
    usersRepo.findByEmail(email),
    rbacRepo.loadRbacSnapshot(),
  ]);
  if (!user) return null;
  const roleMap = new Map(snapshot.roles.map((r) => [r.id, r]));
  const permMap = new Map(snapshot.permissions.map((p) => [p.id, p]));

  const userRoleIds = snapshot.userRoles
    .filter((ur) => ur.user_id === user.id)
    .map((ur) => ur.role_id);

  const roles: RoleCode[] = [];
  const permissions = new Set<string>();

  for (const roleId of userRoleIds) {
    const role = roleMap.get(roleId);
    if (!role || role.status !== "ACTIVE") continue;
    roles.push(role.code);

    const rolePerms = snapshot.rolePermissions.filter((rp) => rp.role_id === roleId);
    for (const rp of rolePerms) {
      const perm = permMap.get(rp.permission_id);
      if (perm) permissions.add(perm.code);
    }
  }

  const scopes = snapshot.userScopes.filter((s) => s.user_id === user.id);

  return { user, roles, permissions, scopes };
}

export function assertActiveActor(actor: ActorContext | null): ActorContext {
  if (!actor) {
    throw new AuthorizationError("Bạn cần đăng nhập để thực hiện thao tác này.", 401, "UNAUTHENTICATED");
  }
  if (actor.user.status === "SUSPENDED" || actor.user.status === "DISABLED") {
    throw new AuthorizationError(
      "Tài khoản của bạn đã bị khóa hoặc vô hiệu hóa. Vui lòng liên hệ quản trị viên.",
      403,
      "ACCOUNT_DISABLED"
    );
  }
  if (actor.user.status === "PENDING") {
    throw new AuthorizationError(
      "Tài khoản của bạn đang chờ quản trị viên kích hoạt.",
      403,
      "ACCOUNT_PENDING"
    );
  }
  return actor;
}

export function hasRole(actor: ActorContext, role: RoleCode): boolean {
  return actor.roles.includes(role);
}

export function hasPermission(
  actor: ActorContext,
  module: ModuleCode,
  action: PermissionAction
): boolean {
  if (actor.roles.includes("SUPER_ADMIN")) return true;
  return actor.permissions.has(permissionKey(module, action));
}

export function assertPermission(
  actor: ActorContext | null,
  module: ModuleCode,
  action: PermissionAction
): ActorContext {
  const active = assertActiveActor(actor);
  if (!hasPermission(active, module, action)) {
    throw new AuthorizationError(
      `Bạn không có quyền '${action}' trên chức năng '${module}'.`,
      403,
      "MISSING_PERMISSION"
    );
  }
  return active;
}

export interface ScopeTarget {
  classId?: string;
  subjectId?: string;
  contentGroup?: ContentGroup;
  requireApproveFlag?: boolean;
}

/**
 * Evaluates Layer-3 Data Scope authorization.
 * SUPER_ADMIN and users with scope_type="ALL" have unrestricted data scope.
 */
export function canAccessScope(actor: ActorContext, target: ScopeTarget): boolean {
  if (actor.roles.includes("SUPER_ADMIN")) return true;

  const relevantScopes = target.requireApproveFlag
    ? actor.scopes.filter((s) => s.can_approve)
    : actor.scopes;

  if (relevantScopes.length === 0) return false;
  if (relevantScopes.some((s) => s.scope_type === "ALL")) return true;

  if (
    target.classId &&
    relevantScopes.some(
      (s) => s.scope_type === "CLASS" && s.scope_id === target.classId
    )
  ) {
    return true;
  }

  if (
    target.subjectId &&
    relevantScopes.some(
      (s) => s.scope_type === "SUBJECT" && s.scope_id === target.subjectId
    )
  ) {
    return true;
  }

  if (
    target.contentGroup &&
    relevantScopes.some(
      (s) => s.scope_type === "CONTENT_GROUP" && s.scope_id === target.contentGroup
    )
  ) {
    return true;
  }

  return false;
}

export function assertScopeAccess(actor: ActorContext, target: ScopeTarget): void {
  if (!canAccessScope(actor, target)) {
    throw new AuthorizationError(
      "Dữ liệu này nằm ngoài phạm vi lớp/môn/nhóm nội dung bạn được phân công.",
      403,
      "OUT_OF_SCOPE"
    );
  }
}

/**
 * Hard Invariant INV-03: No user may approve their own created or submitted question.
 */
export function assertNotSelfApproval(
  actor: ActorContext,
  createdBy: string,
  submittedBy?: string
): void {
  if (actor.user.id === createdBy || (submittedBy && actor.user.id === submittedBy)) {
    throw new AuthorizationError(
      "Không được phép tự phê duyệt câu hỏi do chính mình tạo hoặc gửi.",
      403,
      "SELF_APPROVAL_FORBIDDEN"
    );
  }
}

