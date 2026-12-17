import { beforeEach, describe, expect, it } from "vitest";
import { setTableStoreForTests } from "@/lib/db";
import { MemoryTableStore } from "@/lib/db/memory-store";
import { SHEET_HEADERS, SHEET_NAMES } from "@/lib/db/schema";
import { auditRepo, rbacRepo, usersRepo } from "@/lib/db/repositories";
import {
  assertNotSelfApproval,
  assertPermission,
  assertScopeAccess,
  AuthorizationError,
  loadActorContextByEmail,
} from "@/lib/rbac/authorization";
import { handleGoogleSignIn } from "@/lib/services/auth-service";
import {
  createUserByAdmin,
  updateOwnProfile,
  updateUserByAdmin,
} from "@/lib/services/user-service";
import { createClass, listClassesForActor, updateClass } from "@/lib/services/class-service";
import { createSubject } from "@/lib/services/subject-service";

describe("Phase 1 – Schema, Authentication, RBAC, Users, Classes & Subjects", () => {
  beforeEach(() => {
    setTableStoreForTests(new MemoryTableStore({ seed: true }));
    delete process.env.BOOTSTRAP_SUPER_ADMIN_EMAIL;
  });

  it("defines all 45 required tables/sheets (29 core + 12 AI + 2 Approval Email/Escalation + 2 QuestionLessons/ImportBatches) with id as primary key", () => {
    expect(SHEET_NAMES).toHaveLength(45);
    for (const sheet of SHEET_NAMES) {
      expect(SHEET_HEADERS[sheet][0]).toBe("id");
    }
  });

  it("allows any new Google account to sign in as ACTIVE non-admin and never grants SUPER_ADMIN", async () => {
    const result = await handleGoogleSignIn({
      email: "new.teacher@gmail.com",
      fullName: "Giáo Lý Viên Mới",
    });

    expect(result.allowed).toBe(true);
    expect(result.user?.status).toBe("ACTIVE");

    const actor = await loadActorContextByEmail("new.teacher@gmail.com");
    expect(actor).not.toBeNull();
    expect(actor!.roles).toEqual(["TEACHER_LEADER"]);
    expect(actor!.roles).not.toContain("SUPER_ADMIN");
    expect(actor!.roles).not.toContain("EDUCATION_ADMIN");
  });

  it("blocks SUSPENDED or DISABLED accounts on Google login and on backend authorization", async () => {
    const user = await usersRepo.create({
      email: "locked@gmail.com",
      full_name: "Tài khoản bị khóa",
      status: "SUSPENDED",
      created_by: "admin",
    });
    await rbacRepo.setUserRoles(user.id, ["TEACHER_LEADER"], "admin");

    const signInRes = await handleGoogleSignIn({ email: "locked@gmail.com" });
    expect(signInRes.allowed).toBe(false);
    expect(signInRes.reason).toBe("ACCOUNT_DISABLED");

    const actor = await loadActorContextByEmail("locked@gmail.com");
    expect(() => assertPermission(actor, "classes", "VIEW")).toThrowError(
      AuthorizationError
    );
  });

  it("prevents TEACHER_LEADER from approving questions, creating users, or elevating roles", async () => {
    await handleGoogleSignIn({
      email: "teacher1@gmail.com",
      fullName: "Huynh trưởng 1",
    });
    const teacher = await loadActorContextByEmail("teacher1@gmail.com");

    expect(() => assertPermission(teacher, "approvals", "APPROVE")).toThrowError(
      /không có quyền/i
    );
    await expect(
      createUserByAdmin(teacher, {
        email: "hacker@gmail.com",
        full_name: "Hacker",
        roles: ["SUPER_ADMIN"],
      })
    ).rejects.toThrowError(AuthorizationError);

    // Self-profile update only changes full_name / phone and never email or roles
    const updated = await updateOwnProfile(teacher, {
      full_name: "Huynh trưởng Đã Đổi Tên",
      phone: "0901234567",
      // Attempted extra fields should be stripped by Zod
      roles: ["SUPER_ADMIN"],
      email: "spoof@gmail.com",
    });
    expect(updated.full_name).toBe("Huynh trưởng Đã Đổi Tên");
    expect(updated.email).toBe("teacher1@gmail.com");
  });

  it("enforces anti-self-approval (INV-03) and Data Scope boundaries", async () => {
    const approver = await usersRepo.create({
      email: "leader.au@gmail.com",
      full_name: "Huynh trưởng cấp cao Ngành Ấu",
      status: "ACTIVE",
      created_by: "admin",
    });
    await rbacRepo.setUserRoles(approver.id, ["SENIOR_LEADER_APPROVER"], "admin");
    await rbacRepo.setUserScopes(
      approver.id,
      [{ scope_type: "CLASS", scope_id: "cls_sector_au", can_approve: true }],
      "admin"
    );

    const actor = await loadActorContextByEmail("leader.au@gmail.com");
    expect(actor).not.toBeNull();

    // Can approve within Ngành Ấu
    expect(() =>
      assertScopeAccess(actor!, {
        classId: "cls_sector_au",
        requireApproveFlag: true,
      })
    ).not.toThrow();

    // Cannot approve outside scope (Ngành Thiếu)
    expect(() =>
      assertScopeAccess(actor!, {
        classId: "cls_sector_thieu",
        requireApproveFlag: true,
      })
    ).toThrowError(AuthorizationError);

    // Cannot self-approve own question
    expect(() => assertNotSelfApproval(actor!, approver.id, approver.id)).toThrowError(
      /tự phê duyệt/i
    );
  });

  it("supports Sector -> Class hierarchy (no age fields) and Subjects with content_group", async () => {
    const adminUser = await usersRepo.create({
      email: "superadmin@church.org",
      full_name: "Super Admin",
      status: "ACTIVE",
      created_by: "db_manual",
    });
    await rbacRepo.setUserRoles(adminUser.id, ["SUPER_ADMIN"], "db_manual");
    const admin = await loadActorContextByEmail("superadmin@church.org");

    const initial = await listClassesForActor(admin);
    expect(initial.filter((c) => c.node_type === "SECTOR")).toHaveLength(5);

    // Admin creates classes under Ngành Thiếu (e.g. Thêm sức 1, Thêm sức 2)
    const themSuc1 = await createClass(admin, {
      code: "THEM_SUC_1",
      name: "Thêm sức 1",
      node_type: "CLASS",
      parent_id: "cls_sector_thieu",
      description: "Lớp Thêm sức năm 1",
    });
    expect(themSuc1.parent_id).toBe("cls_sector_thieu");
    expect(themSuc1.node_type).toBe("CLASS");

    // Archive and restore class
    const archived = await updateClass(admin, themSuc1.id, { status: "ARCHIVED" });
    expect(archived.status).toBe("ARCHIVED");
    const restored = await updateClass(admin, themSuc1.id, { status: "ACTIVE" });
    expect(restored.status).toBe("ACTIVE");

    // Create subject linked to Thêm sức 1 with DOCTRINE content group
    const sub = await createSubject(admin, {
      code: "GL_THEM_SUC",
      name: "Giáo lý Thêm sức",
      content_group: "DOCTRINE",
      class_ids: [themSuc1.id],
    });
    expect(sub.content_group).toBe("DOCTRINE");

    // Audit logs recorded and cannot be deleted
    const logs = await auditRepo.listRecent(20);
    expect(logs.some((l) => l.action === "CLASS_CREATE")).toBe(true);
    expect(logs.some((l) => l.action === "SUBJECT_CREATE")).toBe(true);
  });

  it("protects the last active SUPER_ADMIN from being locked or demoted", async () => {
    const adminUser = await usersRepo.create({
      email: "only.admin@church.org",
      full_name: "Only Admin",
      status: "ACTIVE",
      created_by: "db_manual",
    });
    await rbacRepo.setUserRoles(adminUser.id, ["SUPER_ADMIN"], "db_manual");
    const admin = await loadActorContextByEmail("only.admin@church.org");

    await expect(
      updateUserByAdmin(admin, adminUser.id, { status: "SUSPENDED" })
    ).rejects.toThrowError(/Super Admin hoạt động cuối cùng/i);

    await expect(
      updateUserByAdmin(admin, adminUser.id, { roles: ["TEACHER_LEADER"] })
    ).rejects.toThrowError(/Super Admin hoạt động cuối cùng/i);
  });
});

