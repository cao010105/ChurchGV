import { logAudit } from "@/lib/audit/logger";
import { rbacRepo, settingsRepo, usersRepo } from "@/lib/db/repositories";
import { nowIso, safeJsonParse } from "@/lib/utils";
import type { RoleCode, UserRecord } from "@/types/domain";

const FORBIDDEN_DEFAULT_ROLES: RoleCode[] = ["SUPER_ADMIN", "EDUCATION_ADMIN"];

export interface GoogleSignInResult {
  allowed: boolean;
  reason?: "ACCOUNT_DISABLED" | "ACCOUNT_PENDING";
  user?: UserRecord;
}

/**
 * Handles Google OAuth sign-in against the Users database.
 * - Any Google account can log in; new accounts are auto-created with ACTIVE status
 *   and a non-admin default role (never SUPER_ADMIN / EDUCATION_ADMIN).
 * - Admin accounts are added directly into the database (or optionally via BOOTSTRAP_SUPER_ADMIN_EMAIL).
 * - SUSPENDED / DISABLED / PENDING accounts are blocked.
 */
export async function handleGoogleSignIn(profile: {
  email: string;
  fullName?: string | null;
  avatarUrl?: string | null;
}): Promise<GoogleSignInResult> {
  const email = profile.email.toLowerCase().trim();
  const existing = await usersRepo.findByEmail(email);

  if (existing) {
    if (existing.status === "SUSPENDED" || existing.status === "DISABLED") {
      await logAudit({
        userId: existing.id,
        userEmail: existing.email,
        action: "LOGIN_BLOCKED_DISABLED",
        entityType: "User",
        entityId: existing.id,
        metadata: { status: existing.status },
      });
      return { allowed: false, reason: "ACCOUNT_DISABLED", user: existing };
    }

    if (existing.status === "PENDING") {
      await logAudit({
        userId: existing.id,
        userEmail: existing.email,
        action: "LOGIN_BLOCKED_PENDING",
        entityType: "User",
        entityId: existing.id,
      });
      return { allowed: false, reason: "ACCOUNT_PENDING", user: existing };
    }

    const updated = await usersRepo.update(existing.id, {
      last_login_at: nowIso(),
      avatar_url: profile.avatarUrl ?? existing.avatar_url,
      updated_by: existing.id,
    });

    await logAudit({
      userId: existing.id,
      userEmail: existing.email,
      action: "LOGIN_SUCCESS",
      entityType: "User",
      entityId: existing.id,
    });

    return { allowed: true, user: updated ?? existing };
  }

  // Optional env bootstrap for initial owner setup
  const bootstrapEmail = (process.env.BOOTSTRAP_SUPER_ADMIN_EMAIL ?? "")
    .toLowerCase()
    .trim();
  const isBootstrapAdmin = Boolean(bootstrapEmail) && bootstrapEmail === email;

  let assignedRole: RoleCode = "TEACHER_LEADER";
  if (isBootstrapAdmin) {
    assignedRole = "SUPER_ADMIN";
  } else {
    const setting = await settingsRepo.getByKey("default_new_user_role");
    const configured = safeJsonParse<RoleCode>(
      setting?.value_json,
      "TEACHER_LEADER"
    );
    // Hard guard: never auto-grant admin roles on first Google login
    assignedRole = FORBIDDEN_DEFAULT_ROLES.includes(configured)
      ? "TEACHER_LEADER"
      : configured;
  }

  const created = await usersRepo.create({
    email,
    full_name: profile.fullName?.trim() || email.split("@")[0],
    avatar_url: profile.avatarUrl ?? "",
    status: "ACTIVE",
    created_by: "google_oauth",
  });

  await usersRepo.update(created.id, {
    last_login_at: nowIso(),
    updated_by: created.id,
  });

  await rbacRepo.setUserRoles(created.id, [assignedRole], "system");
  await rbacRepo.setUserScopes(
    created.id,
    [{ scope_type: "ALL", scope_id: "*", can_approve: isBootstrapAdmin }],
    "system"
  );

  await logAudit({
    userId: created.id,
    userEmail: created.email,
    action: "USER_AUTO_REGISTERED",
    entityType: "User",
    entityId: created.id,
    changes: { assignedRole, status: "ACTIVE" },
  });

  await logAudit({
    userId: created.id,
    userEmail: created.email,
    action: "LOGIN_SUCCESS",
    entityType: "User",
    entityId: created.id,
  });

  return { allowed: true, user: created };
}

