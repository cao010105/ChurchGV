import { beforeEach, describe, expect, it } from "vitest";
import { setTableStoreForTests } from "@/lib/db";
import { MemoryTableStore } from "@/lib/db/memory-store";
import { rbacRepo, usersRepo } from "@/lib/db/repositories";
import { approvalsRepo, questionsRepo } from "@/lib/db/question-repositories";
import {
  AuthorizationError,
  loadActorContextByEmail,
} from "@/lib/rbac/authorization";
import { createSubject } from "@/lib/services/subject-service";
import {
  createQuestion,
  editQuestion,
  getQuestionDetailForActor,
} from "@/lib/services/question-service";
import {
  reviewSubmission,
  submitQuestionForApproval,
} from "@/lib/services/approval-service";
import {
  commitBulkImportRows,
  generateImportTemplateBuffer,
  parseExcelOrCsvBuffer,
  validateImportRows,
} from "@/lib/services/bulk-import-service";

async function seedActors() {
  const adminU = await usersRepo.create({
    email: "admin@church.org",
    full_name: "Super Admin",
    status: "ACTIVE",
    created_by: "system",
  });
  await rbacRepo.setUserRoles(adminU.id, ["SUPER_ADMIN"], "system");

  const priestU = await usersRepo.create({
    email: "cha@church.org",
    full_name: "Cha Xứ",
    status: "ACTIVE",
    created_by: "system",
  });
  await rbacRepo.setUserRoles(priestU.id, ["PRIEST_APPROVER"], "system");
  await rbacRepo.setUserScopes(
    priestU.id,
    [{ scope_type: "ALL", scope_id: "*", can_approve: true }],
    "system"
  );

  const seniorU = await usersRepo.create({
    email: "truong@church.org",
    full_name: "Huynh trưởng cấp cao",
    status: "ACTIVE",
    created_by: "system",
  });
  await rbacRepo.setUserRoles(seniorU.id, ["SENIOR_LEADER_APPROVER"], "system");
  await rbacRepo.setUserScopes(
    seniorU.id,
    [{ scope_type: "CLASS", scope_id: "cls_sector_thieu", can_approve: true }],
    "system"
  );

  const teacherU = await usersRepo.create({
    email: "gv@church.org",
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

  return {
    admin: (await loadActorContextByEmail("admin@church.org"))!,
    priest: (await loadActorContextByEmail("cha@church.org"))!,
    senior: (await loadActorContextByEmail("truong@church.org"))!,
    teacher: (await loadActorContextByEmail("gv@church.org"))!,
  };
}

const SAMPLE_MCQ = {
  class_id: "cls_sector_thieu",
  question_type: "SINGLE_CHOICE" as const,
  difficulty_level: "REMEMBER" as const,
  stem_html: "Có bao nhiêu Bí tích trong Giáo hội Công giáo?",
  options: [
    { option_key: "A", content_html: "5", is_correct: false },
    { option_key: "B", content_html: "7", is_correct: true },
    { option_key: "C", content_html: "10", is_correct: false },
    { option_key: "D", content_html: "12", is_correct: false },
  ],
  suggested_points: 1,
  source_reference: "GLCG 1113",
};

describe("Phase 2 – Question Bank, Versioning, QL-01 Approval & Bulk Import", () => {
  beforeEach(() => {
    setTableStoreForTests(new MemoryTableStore({ seed: true }));
  });

  it("never puts newly created or PENDING questions into the official APPROVED bank", async () => {
    const { admin, teacher } = await seedActors();
    const sub = await createSubject(admin, {
      code: "GL_THIEU",
      name: "Giáo lý Thiếu",
      content_group: "DOCTRINE",
      class_ids: ["cls_sector_thieu"],
    });

    const q = await createQuestion(teacher, {
      ...SAMPLE_MCQ,
      subject_id: sub.id,
      submit_immediately: true,
    });

    expect(q.status).toBe("PENDING");
    expect(q.approved_version_id).toBe("");
    const official = await questionsRepo.listApprovedQuestions();
    expect(official).toHaveLength(0);
  });

  it("enforces 2-step QL-01 approval (Senior Leader Step 1 -> Priest Step 2) for DOCTRINE questions", async () => {
    const { admin, priest, senior, teacher } = await seedActors();
    const doctrineSub = await createSubject(admin, {
      code: "GL_CAN_BAN",
      name: "Giáo lý Căn bản",
      content_group: "DOCTRINE",
      class_ids: ["cls_sector_thieu"],
    });

    const q = await createQuestion(teacher, {
      ...SAMPLE_MCQ,
      subject_id: doctrineSub.id,
      submit_immediately: true,
    });
    const [submission] = await approvalsRepo.listSubmissions();

    // Anti-self-approval: teacher cannot approve own question
    await expect(
      reviewSubmission(teacher, submission.id, { action: "APPROVE" })
    ).rejects.toThrowError(AuthorizationError);

    // Step 1: Senior Leader approves -> stays PENDING at Step 2 waiting for Priest!
    const step1Res = await reviewSubmission(senior, submission.id, {
      action: "APPROVE",
    });
    expect(step1Res.finalApproved).toBe(false);
    expect(step1Res.statusAfter).toBe("PENDING:STEP_2_PRIEST");
    expect(await questionsRepo.listApprovedQuestions()).toHaveLength(0);

    // Senior Leader cannot approve Step 2 (must be Priest)
    await expect(
      reviewSubmission(senior, submission.id, { action: "APPROVE" })
    ).rejects.toThrowError(/Cha/i);

    // Step 2: Priest approves -> enters Official Approved Bank!
    const step2Res = await reviewSubmission(priest, submission.id, {
      action: "APPROVE",
    });
    expect(step2Res.finalApproved).toBe(true);
    const official = await questionsRepo.listApprovedQuestions();
    expect(official).toHaveLength(1);
    expect(official[0].id).toBe(q.id);
    expect(official[0].approved_version_id).toBe(q.current_version_id);
  });

  it("allows 1-step approval for GENERAL content group and requires reason for REJECT / REQUEST_REVISION", async () => {
    const { admin, senior, teacher } = await seedActors();
    const genSub = await createSubject(admin, {
      code: "SH_THIEU",
      name: "Sinh hoạt Thiếu Nhi",
      content_group: "GENERAL",
      class_ids: ["cls_sector_thieu"],
    });

    const q = await createQuestion(teacher, {
      ...SAMPLE_MCQ,
      subject_id: genSub.id,
      stem_html: "Khẩu hiệu của Ngành Thiếu Nhi là gì?",
      submit_immediately: true,
    });
    const [subm] = await approvalsRepo.listSubmissions();

    // Reject without reason must fail validation
    await expect(
      reviewSubmission(senior, subm.id, { action: "REJECT", reason: "" })
    ).rejects.toThrow();

    // Request revision with reason works
    await reviewSubmission(senior, subm.id, {
      action: "REQUEST_REVISION",
      reason: "Cần bổ sung rõ trích dẫn sách phong trào.",
    });
    const afterRev = await questionsRepo.findQuestionById(q.id);
    expect(afterRev?.status).toBe("REVISION_REQUIRED");

    // Re-submit and 1-step approve
    const resubm = await submitQuestionForApproval(teacher, q.id);
    const res = await reviewSubmission(senior, resubm.id, { action: "APPROVE" });
    expect(res.finalApproved).toBe(true);
    expect(await questionsRepo.listApprovedQuestions()).toHaveLength(1);
  });

  it("preserves approved_version_id when editing an APPROVED question and requires re-approval for v2", async () => {
    const { admin, senior, teacher } = await seedActors();
    const genSub = await createSubject(admin, {
      code: "SH_2",
      name: "Sinh hoạt 2",
      content_group: "GENERAL",
      class_ids: ["cls_sector_thieu"],
    });

    const q = await createQuestion(teacher, {
      ...SAMPLE_MCQ,
      subject_id: genSub.id,
      submit_immediately: true,
    });
    const [subm1] = await approvalsRepo.listSubmissions();
    await reviewSubmission(senior, subm1.id, { action: "APPROVE" });

    const approvedV1Id = q.current_version_id;

    // Edit approved question -> creates v2 in PENDING, preserves approved_version_id = v1
    const edited = await editQuestion(teacher, q.id, {
      ...SAMPLE_MCQ,
      subject_id: genSub.id,
      stem_html: "Có tất cả bao nhiêu Bí tích trong Giáo hội Công giáo?",
    });

    expect(edited.status).toBe("APPROVED");
    expect(edited.approved_version_id).toBe(approvedV1Id);
    expect(edited.current_version_id).not.toBe(approvedV1Id);

    const detail = await getQuestionDetailForActor(teacher, q.id);
    expect(detail.versions).toHaveLength(2);
    expect(detail.has_pending_revision).toBe(true);
  });

  it("validates Excel template import, detects duplicates/errors, and never auto-approves imported rows", async () => {
    const { admin, teacher } = await seedActors();
    await createSubject(admin, {
      code: "GL_CAN_BAN",
      name: "Giáo lý Căn bản",
      content_group: "DOCTRINE",
      class_ids: ["cls_sector_thieu"],
    });

    const templateBuf = await generateImportTemplateBuffer();
    const parsed = await parseExcelOrCsvBuffer(templateBuf, "template.xlsx");
    expect(parsed).toHaveLength(1);

    // Validate 1 valid row + 1 duplicate row + 1 invalid row
    const validated = await validateImportRows(teacher, [
      parsed[0],
      { ...parsed[0], rowNumber: 3 },
      { ...parsed[0], rowNumber: 4, class_code: "UNKNOWN_CLASS" },
    ]);

    expect(validated[0].valid).toBe(true);
    expect(validated[0].isDuplicate).toBe(false);
    expect(validated[1].isDuplicate).toBe(true);
    expect(validated[2].valid).toBe(false);

    const commitRes = await commitBulkImportRows(
      teacher,
      validated.map((v) => v.raw),
      { submitToApproval: true, skipDuplicates: true }
    );
    expect(commitRes.importedCount).toBe(1);
    expect(commitRes.skippedCount).toBe(2);

    // Imported question must be PENDING, NEVER APPROVED
    const official = await questionsRepo.listApprovedQuestions();
    expect(official).toHaveLength(0);
    const all = await questionsRepo.listQuestions();
    expect(all[0].status).toBe("PENDING");
  });
});

