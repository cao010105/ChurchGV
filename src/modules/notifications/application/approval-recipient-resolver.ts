import { logAudit } from "@/lib/audit/logger";
import { classesRepo, rbacRepo, usersRepo } from "@/lib/db/repositories";
import { notificationsRepo } from "@/lib/db/question-repositories";
import { canAccessScope, hasPermission } from "@/lib/rbac/authorization";
import type {
  ActorContext,
  QuestionRecord,
  RoleCode,
} from "@/types/domain";
import type { ApprovalLevel, ResolvedRecipient } from "../domain/types";
import { approvalNotificationsRepo } from "../infrastructure/notification-repositories";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Centralized recipient resolver for QL-01 approval & escalation emails.
 * - Reads real Roles, Permissions, UserScopes, and User status from DB.
 * - Strictly enforces ACTIVE status, valid email, approvals:approve permission,
 *   target role (SENIOR_LEADER_APPROVER or PRIEST_APPROVER), UserScopes + can_approve,
 *   and excludes question creator/submitter (INV-03).
 * - Zero hardcoded emails.
 */
export async function resolveApprovalRecipients(
  question: QuestionRecord,
  approvalLevel: ApprovalLevel,
  options?: { excludeUserIds?: string[] }
): Promise<ResolvedRecipient[]> {
  const [users, rbac, classes] = await Promise.all([
    usersRepo.list(),
    rbacRepo.loadRbacSnapshot(),
    classesRepo.list(),
  ]);

  const roleMap = new Map(rbac.roles.map((r) => [r.id, r]));
  const permMap = new Map(rbac.permissions.map((p) => [p.id, p]));
  const cls = classes.find((c) => c.id === question.class_id);
  const parentSectorId = cls?.parent_id || undefined;

  const excluded = new Set<string>([
    question.created_by,
    ...(options?.excludeUserIds ?? []),
  ]);

  const seenEmails = new Set<string>();
  const recipients: ResolvedRecipient[] = [];

  for (const user of users) {
    if (user.status !== "ACTIVE") continue;
    if (excluded.has(user.id)) continue;

    const email = (user.email || "").trim().toLowerCase();
    if (!EMAIL_REGEX.test(email)) continue;
    if (seenEmails.has(email)) continue;

    // Build real ActorContext for this user
    const userRoleIds = rbac.userRoles
      .filter((ur) => ur.user_id === user.id)
      .map((ur) => ur.role_id);

    const roles: RoleCode[] = [];
    const permissions = new Set<string>();

    for (const roleId of userRoleIds) {
      const role = roleMap.get(roleId);
      if (!role || role.status !== "ACTIVE") continue;
      roles.push(role.code);

      const rolePerms = rbac.rolePermissions.filter(
        (rp) => rp.role_id === roleId
      );
      for (const rp of rolePerms) {
        const perm = permMap.get(rp.permission_id);
        if (perm) permissions.add(perm.code);
      }
    }

    // Must hold the exact target approval role
    if (!roles.includes(approvalLevel)) continue;

    const scopes = rbac.userScopes.filter((s) => s.user_id === user.id);
    const candidateActor: ActorContext = {
      user,
      roles,
      permissions,
      scopes,
    };

    // Must hold real permission approvals:approve
    if (!hasPermission(candidateActor, "approvals", "APPROVE")) continue;

    // Scope & can_approve verification
    const hasExplicitScopes = scopes.length > 0;
    const mustCheckScope =
      approvalLevel === "SENIOR_LEADER_APPROVER" || hasExplicitScopes;

    if (mustCheckScope) {
      const inScope =
        canAccessScope(candidateActor, {
          classId: question.class_id,
          subjectId: question.subject_id,
          contentGroup: question.content_group,
          requireApproveFlag: true,
        }) ||
        (parentSectorId
          ? canAccessScope(candidateActor, {
              classId: parentSectorId,
              requireApproveFlag: true,
            })
          : false);

      if (!inScope) continue;
    }

    seenEmails.add(email);
    recipients.push({
      userId: user.id,
      fullName: user.full_name,
      email,
      roles,
    });
  }

  return recipients;
}

/**
 * When no eligible approver is found:
 * - NEVER auto-approves the question.
 * - Saves a FAILED notification record for visibility.
 * - Logs an audit warning and notifies Admin users in-app.
 */
export async function recordNoRecipientWarning(params: {
  question: QuestionRecord;
  submissionId: string;
  approvalLevel: ApprovalLevel;
  actorId: string;
  actorEmail: string;
}): Promise<void> {
  const levelLabel =
    params.approvalLevel === "PRIEST_APPROVER"
      ? "Cha phê duyệt cấp cao"
      : "Huynh trưởng cấp cao";

  const warningMessage = `Không tìm thấy ${levelLabel} đang hoạt động và có quyền phê duyệt trong phạm vi câu hỏi ${params.question.code}.`;

  const idempotencyKey = `no_recipient:${params.submissionId}:${params.approvalLevel}`;
  const existing =
    await approvalNotificationsRepo.findByIdempotencyKey(idempotencyKey);
  if (!existing) {
    await approvalNotificationsRepo.create({
      approval_request_id: params.submissionId,
      recipient_user_id: "",
      recipient_email: "",
      notification_type: "ADMIN_NO_RECIPIENT_WARNING",
      status: "FAILED",
      attempt_count: 0,
      last_error: warningMessage,
      idempotency_key: idempotencyKey,
    });
  }

  await logAudit({
    userId: params.actorId,
    userEmail: params.actorEmail,
    action: "APPROVAL_NO_RECIPIENT_WARNING",
    entityType: "Question",
    entityId: params.question.id,
    changes: {
      submissionId: params.submissionId,
      approvalLevel: params.approvalLevel,
      warning: warningMessage,
    },
  });

  // Notify active SUPER_ADMIN / EDUCATION_ADMIN in-app
  const [users, rbac] = await Promise.all([
    usersRepo.list(),
    rbacRepo.loadRbacSnapshot(),
  ]);
  const adminRoleIds = new Set(
    rbac.roles
      .filter(
        (r) =>
          r.status === "ACTIVE" &&
          (r.code === "SUPER_ADMIN" || r.code === "EDUCATION_ADMIN")
      )
      .map((r) => r.id)
  );
  const adminIds = Array.from(
    new Set(
      rbac.userRoles
        .filter((ur) => adminRoleIds.has(ur.role_id))
        .map((ur) => ur.user_id)
    )
  ).filter((uid) => users.some((u) => u.id === uid && u.status === "ACTIVE"));

  if (adminIds.length > 0) {
    await notificationsRepo.createMany(
      adminIds.map((uid) => ({
        user_id: uid,
        type: "APPROVAL_WARNING",
        title: `Cảnh báo: Chưa có ${levelLabel} nhận thông báo`,
        message: warningMessage,
        link_url: "/approvals",
      }))
    );
  }
}

