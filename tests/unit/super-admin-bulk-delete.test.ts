import { beforeEach, describe, expect, it } from "vitest";
import { setTableStoreForTests } from "@/lib/db";
import { MemoryTableStore } from "@/lib/db/memory-store";
import { approvalsRepo, questionsRepo } from "@/lib/db/question-repositories";
import { auditRepo, classesRepo, rbacRepo, subjectsRepo, usersRepo } from "@/lib/db/repositories";
import { AuthorizationError, loadActorContextByEmail } from "@/lib/rbac/authorization";
import { reviewSubmission } from "@/lib/services/approval-service";
import { createClass } from "@/lib/services/class-service";
import { createQuestion } from "@/lib/services/question-service";
import { createSubject, listSubjectsForActor } from "@/lib/services/subject-service";
import {
  BULK_DELETE_CONFIRM_PHRASE,
  bulkDeleteService,
  HARD_DELETE_CONFIRM_PHRASE,
} from "@/modules/admin/application/bulk-delete-service";

async function seedActorsAndData() {
  const superAdminU = await usersRepo.create({
    email: "super@church.org",
    full_name: "Super Admin",
    status: "ACTIVE",
    created_by: "system",
  });
  await rbacRepo.setUserRoles(superAdminU.id, ["SUPER_ADMIN"], "system");

  const eduAdminU = await usersRepo.create({
    email: "eduadmin@church.org",
    full_name: "Admin Giáo lý",
    status: "ACTIVE",
    created_by: "system",
  });
  await rbacRepo.setUserRoles(eduAdminU.id, ["EDUCATION_ADMIN"], "system");
  await rbacRepo.setUserScopes(
    eduAdminU.id,
    [{ scope_type: "ALL", scope_id: "*", can_approve: true }],
    "system"
  );

  const teacherU = await usersRepo.create({
    email: "teacher@church.org",
    full_name: "Giáo lý viên",
    status: "ACTIVE",
    created_by: "system",
  });
  await rbacRepo.setUserRoles(teacherU.id, ["TEACHER_LEADER"], "system");
  await rbacRepo.setUserScopes(
    teacherU.id,
    [{ scope_type: "ALL", scope_id: "*", can_approve: false }],
    "system"
  );

  const superAdmin = (await loadActorContextByEmail("super@church.org"))!;
  const eduAdmin = (await loadActorContextByEmail("eduadmin@church.org"))!;
  const teacher = (await loadActorContextByEmail("teacher@church.org"))!;

  // Ensure 2 fixed system subjects exist
  await listSubjectsForActor(superAdmin);

  // Create 1 legacy subject (to be cleaned up)
  const legacySub = await createSubject(superAdmin, {
    code: "MON_CU_01",
    name: "Môn cũ không dùng",
    content_group: "GENERAL",
    class_ids: [],
  });

  // Create 1 Class under Ngành Chiên
  const cls1 = await createClass(superAdmin, {
    code: "CHIEN_CON_1",
    name: "Chiên Con 1",
    node_type: "CLASS",
    parent_id: "cls_sector_chien",
    sort_order: 1,
    status: "ACTIVE",
  });

  // Create 1 unreferenced draft question and 1 approved question (with approval history)
  const qDraft = await createQuestion(teacher, {
    department_id: "cls_sector_chien",
    class_id: cls1.id,
    subject_id: "sub_giao_ly",
    question_type: "SINGLE_CHOICE",
    difficulty_level: "REMEMBER",
    stem_html: "Câu hỏi nháp chưa duyệt?",
    options: [
      { option_key: "A", content_html: "A", is_correct: true },
      { option_key: "B", content_html: "B", is_correct: false },
    ],
    submit_immediately: false,
  });

  const qApproved = await createQuestion(teacher, {
    department_id: "cls_sector_chien",
    class_id: cls1.id,
    subject_id: legacySub.id,
    question_type: "SINGLE_CHOICE",
    difficulty_level: "REMEMBER",
    stem_html: "Câu hỏi đã duyệt có lịch sử phê duyệt?",
    options: [
      { option_key: "A", content_html: "A", is_correct: true },
      { option_key: "B", content_html: "B", is_correct: false },
    ],
    submit_immediately: true,
  });
  const [subm] = await approvalsRepo.listSubmissions();
  await reviewSubmission(superAdmin, subm.id, { action: "APPROVE" });

  return { superAdmin, eduAdmin, teacher, legacySub, cls1, qDraft, qApproved };
}

describe("Super Admin Exclusive Bulk Delete & Audit Safety", () => {
  beforeEach(() => {
    setTableStoreForTests(new MemoryTableStore({ seed: true }));
  });

  it("strictly blocks non-Super Admin roles (including EDUCATION_ADMIN & TEACHER_LEADER) at backend", async () => {
    const { eduAdmin, teacher, legacySub } = await seedActorsAndData();

    await expect(bulkDeleteService.loadWorkspace(eduAdmin)).rejects.toThrow(
      AuthorizationError
    );
    await expect(bulkDeleteService.loadWorkspace(teacher)).rejects.toThrow(
      AuthorizationError
    );
    await expect(
      bulkDeleteService.execute(eduAdmin, {
        entityType: "LEGACY_SUBJECTS",
        ids: [legacySub.id],
        mode: "SOFT",
        confirmPhrase: BULK_DELETE_CONFIRM_PHRASE,
        reason: "Thử gọi trực tiếp API",
      })
    ).rejects.toThrow(/Super Admin/i);
  });

  it("never deletes the 2 fixed system subjects (GIAO_LY & KINH_THANH) or parent SECTOR nodes", async () => {
    const { superAdmin, legacySub } = await seedActorsAndData();

    const subPreview = await bulkDeleteService.preview(superAdmin, {
      entityType: "LEGACY_SUBJECTS",
      ids: ["sub_giao_ly", "sub_kinh_thanh", legacySub.id],
      mode: "SOFT",
    });
    expect(subPreview.blockedCount).toBe(2);
    expect(subPreview.deletableCount).toBe(1);

    const execRes = await bulkDeleteService.execute(superAdmin, {
      entityType: "LEGACY_SUBJECTS",
      ids: ["sub_giao_ly", "sub_kinh_thanh", legacySub.id],
      mode: "SOFT",
      confirmPhrase: BULK_DELETE_CONFIRM_PHRASE,
      reason: "Dọn dẹp môn học cũ sau chuẩn hóa",
    });
    expect(execRes.succeededIds).toEqual([legacySub.id]);
    expect(execRes.failedCount).toBe(2);

    // Fixed subjects stay ACTIVE!
    expect((await subjectsRepo.findById("sub_giao_ly"))?.status).toBe("ACTIVE");
    expect((await subjectsRepo.findById("sub_kinh_thanh"))?.status).toBe("ACTIVE");

    // Parent SECTOR node cannot be deleted via CLASSES
    const clsPreview = await bulkDeleteService.preview(superAdmin, {
      entityType: "CLASSES",
      ids: ["cls_sector_chien"],
      mode: "SOFT",
    });
    expect(clsPreview.blockedCount).toBe(1);
    expect(clsPreview.items[0].blockedReason).toMatch(/Ngành cha/i);
  });

  it("enforces confirmation phrase, re-auth email for HARD delete, protects approval history, and supports soft-delete restore + audit log", async () => {
    const { superAdmin, qDraft, qApproved, cls1 } = await seedActorsAndData();

    // Wrong confirm phrase -> rejected
    await expect(
      bulkDeleteService.execute(superAdmin, {
        entityType: "QUESTIONS",
        ids: [qDraft.id],
        mode: "SOFT",
        confirmPhrase: "SAI CUM TU",
        reason: "Test sai cụm từ",
      })
    ).rejects.toThrow(/Cụm từ xác nhận/i);

    // HARD delete without matching Super Admin email -> rejected
    await expect(
      bulkDeleteService.execute(superAdmin, {
        entityType: "QUESTIONS",
        ids: [qDraft.id],
        mode: "HARD",
        confirmPhrase: BULK_DELETE_CONFIRM_PHRASE,
        hardDeleteConfirmPhrase: HARD_DELETE_CONFIRM_PHRASE,
        confirmSuperAdminEmail: "wrong@church.org",
        reason: "Test sai email xác thực",
      })
    ).rejects.toThrow(/Email xác nhận/i);

    // HARD delete: Super Admin can hard-delete both draft & approved questions while preserving immutable QuestionApprovals!
    const approvalsBefore = await approvalsRepo.listApprovalsByQuestion(qApproved.id);
    expect(approvalsBefore.length).toBeGreaterThan(0);

    const hardRes = await bulkDeleteService.execute(superAdmin, {
      entityType: "QUESTIONS",
      ids: [qDraft.id, qApproved.id],
      mode: "HARD",
      confirmPhrase: BULK_DELETE_CONFIRM_PHRASE,
      hardDeleteConfirmPhrase: HARD_DELETE_CONFIRM_PHRASE,
      confirmSuperAdminEmail: superAdmin.user.email,
      reason: "Xóa câu hỏi cũ/nháp không còn sử dụng",
    });
    expect(hardRes.succeededIds).toEqual([qDraft.id, qApproved.id]);
    expect(hardRes.failedCount).toBe(0);
    expect(await questionsRepo.findQuestionById(qDraft.id)).toBeNull();
    expect(await questionsRepo.findQuestionById(qApproved.id)).toBeNull();
    // Immutable approval history is preserved!
    expect(await approvalsRepo.listApprovalsByQuestion(qApproved.id)).toHaveLength(
      approvalsBefore.length
    );

    // Soft delete class -> INACTIVE -> Restore -> ACTIVE
    await bulkDeleteService.execute(superAdmin, {
      entityType: "CLASSES",
      ids: [cls1.id],
      mode: "SOFT",
      confirmPhrase: BULK_DELETE_CONFIRM_PHRASE,
      reason: "Tạm ẩn lớp thử nghiệm",
    });
    expect((await classesRepo.findById(cls1.id))?.status).toBe("INACTIVE");

    const restored = await bulkDeleteService.restore(superAdmin, {
      entityType: "CLASSES",
      ids: [cls1.id],
    });
    expect(restored.restoredCount).toBe(1);
    expect((await classesRepo.findById(cls1.id))?.status).toBe("ACTIVE");

    // Audit log records all bulk operations immutably
    const logs = await auditRepo.listRecent(50);
    expect(logs.some((l) => l.action === "BULK_DELETE_HARD")).toBe(true);
    expect(logs.some((l) => l.action === "BULK_DELETE_SOFT")).toBe(true);
    expect(logs.some((l) => l.action === "BULK_RESTORE")).toBe(true);
  });
});
