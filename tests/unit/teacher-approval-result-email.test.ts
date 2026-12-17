import { beforeEach, describe, expect, it } from "vitest";
import { getTableStore, setTableStoreForTests } from "@/lib/db";
import { MemoryTableStore } from "@/lib/db/memory-store";
import { rbacRepo, usersRepo } from "@/lib/db/repositories";
import { approvalsRepo, questionsRepo } from "@/lib/db/question-repositories";
import { loadActorContextByEmail } from "@/lib/rbac/authorization";
import { createSubject } from "@/lib/services/subject-service";
import { createClass } from "@/lib/services/class-service";
import { createQuestion } from "@/lib/services/question-service";
import { reviewSubmission, submitQuestionForApproval } from "@/lib/services/approval-service";
import { createTopic } from "@/lib/services/curriculum-service";
import { confirmBlueprint, createBlueprint } from "@/lib/services/blueprint-service";
import { generateExam } from "@/lib/services/exam-generator-service";
import {
  EmailNotificationService,
  setEmailProviderForTests,
} from "@/modules/notifications/application/email-notification-service";
import {
  escalateSubmissionToPriest,
  retryFailedApprovalNotification,
} from "@/modules/notifications/application/escalation-service";
import { resolveQuestionSubmitter } from "@/modules/notifications/application/teacher-result-email-service";
import { approvalNotificationsRepo } from "@/modules/notifications/infrastructure/notification-repositories";
import type { EmailMessage, IEmailProvider } from "@/modules/notifications/domain/types";

async function seedActors() {
  const adminU = await usersRepo.create({
    email: "admin@church.org",
    full_name: "Super Admin",
    status: "ACTIVE",
    created_by: "system",
  });
  await rbacRepo.setUserRoles(adminU.id, ["SUPER_ADMIN"], "system");

  const teacherAU = await usersRepo.create({
    email: "glv.a@church.org",
    full_name: "Giáo lý viên An",
    status: "ACTIVE",
    created_by: "system",
  });
  await rbacRepo.setUserRoles(teacherAU.id, ["TEACHER_LEADER"], "system");
  await rbacRepo.setUserScopes(
    teacherAU.id,
    [{ scope_type: "ALL", scope_id: "*", can_approve: false }],
    "system"
  );

  const teacherBU = await usersRepo.create({
    email: "glv.b@church.org",
    full_name: "Giáo lý viên Bình",
    status: "ACTIVE",
    created_by: "system",
  });
  await rbacRepo.setUserRoles(teacherBU.id, ["TEACHER_LEADER"], "system");
  await rbacRepo.setUserScopes(
    teacherBU.id,
    [{ scope_type: "ALL", scope_id: "*", can_approve: false }],
    "system"
  );

  const leaderU = await usersRepo.create({
    email: "huynhtruong@church.org",
    full_name: "Huynh trưởng Cấp cao",
    status: "ACTIVE",
    created_by: "system",
  });
  await rbacRepo.setUserRoles(leaderU.id, ["SENIOR_LEADER_APPROVER"], "system");
  await rbacRepo.setUserScopes(
    leaderU.id,
    [{ scope_type: "ALL", scope_id: "*", can_approve: true }],
    "system"
  );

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

  return {
    admin: (await loadActorContextByEmail("admin@church.org"))!,
    teacherA: (await loadActorContextByEmail("glv.a@church.org"))!,
    teacherB: (await loadActorContextByEmail("glv.b@church.org"))!,
    leader: (await loadActorContextByEmail("huynhtruong@church.org"))!,
    priest: (await loadActorContextByEmail("cha@church.org"))!,
  };
}

describe("Addendum – Teacher Approval Result Email (Two-way Notification)", () => {
  let sentEmails: EmailMessage[];
  let failProvider: boolean;

  beforeEach(() => {
    setTableStoreForTests(new MemoryTableStore({ seed: true }));
    sentEmails = [];
    failProvider = false;
    const provider: IEmailProvider = {
      name: "test-resend",
      async send(msg) {
        if (failProvider) {
          return { ok: false, provider: "test-resend", error: "Resend 503" };
        }
        sentEmails.push(msg);
        return { ok: true, provider: "test-resend", messageId: `m_${sentEmails.length}` };
      },
    };
    setEmailProviderForTests(provider);
  });

  it("1, 2, 3, 9, 10: sends APPROVED, REJECTED (with official reason), and REVISION_REQUIRED emails strictly to submitter from both Senior Leader & Priest levels", async () => {
    const { admin, teacherA, leader, priest } = await seedActors();
    const subGeneral = await createSubject(admin, {
      code: "SH_GEN",
      name: "Sinh hoạt Chung",
      content_group: "GENERAL",
      class_ids: ["cls_sector_thieu"],
    });
    const subDoctrine = await createSubject(admin, {
      code: "GL_DOC",
      name: "Giáo lý Căn bản",
      content_group: "DOCTRINE",
      class_ids: ["cls_sector_thieu"],
    });

    // Case 1: APPROVED by Senior Leader
    await createQuestion(teacherA, {
      class_id: "cls_sector_thieu",
      subject_id: subGeneral.id,
      question_type: "SINGLE_CHOICE",
      difficulty_level: "REMEMBER",
      stem_html: "Câu hỏi được Huynh trưởng duyệt?",
      options: [
        { option_key: "A", content_html: "Đáp án A", is_correct: true },
        { option_key: "B", content_html: "Đáp án B", is_correct: false },
      ],
      submit_immediately: true,
    });
    const [sub1] = await approvalsRepo.listSubmissions();
    sentEmails = [];

    const resolved = await resolveQuestionSubmitter(sub1.id);
    expect(resolved?.email).toBe("glv.a@church.org");

    await reviewSubmission(leader, sub1.id, { action: "APPROVE" });
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].to).toBe("glv.a@church.org");
    expect(sentEmails[0].subject).toBe(
      "[CHURCH GV] Kết quả phê duyệt câu hỏi – Giáo lý viên An"
    );
    expect(sentEmails[0].text).toContain("Được duyệt: 1");
    // 9. Other users (teacherB, leader, priest) did NOT receive submitter's result email
    expect(sentEmails.some((e) => e.to === "glv.b@church.org")).toBe(false);
    expect(sentEmails.some((e) => e.to === "huynhtruong@church.org")).toBe(false);

    // Case 2: REJECTED with exact official reason
    await createQuestion(teacherA, {
      class_id: "cls_sector_thieu",
      subject_id: subGeneral.id,
      question_type: "SINGLE_CHOICE",
      difficulty_level: "REMEMBER",
      stem_html: "Câu hỏi bị từ chối vì sai kiến thức?",
      options: [
        { option_key: "A", content_html: "A", is_correct: true },
        { option_key: "B", content_html: "B", is_correct: false },
      ],
      submit_immediately: true,
    });
    const sub2 = (await approvalsRepo.listSubmissions()).find(
      (s) => s.id !== sub1.id
    )!;
    sentEmails = [];

    await reviewSubmission(leader, sub2.id, {
      action: "REJECT",
      reason: "Sai mốc lịch sử Công đồng Vatican II.",
    });
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].to).toBe("glv.a@church.org");
    expect(sentEmails[0].text).toContain("Sai mốc lịch sử Công đồng Vatican II.");
    expect(sentEmails[0].html).toContain("Sai mốc lịch sử Công đồng Vatican II.");

    // Case 3 & 10: REVISION_REQUIRED by Priest (after Step 1)
    await createQuestion(teacherA, {
      class_id: "cls_sector_thieu",
      subject_id: subDoctrine.id,
      question_type: "SINGLE_CHOICE",
      difficulty_level: "UNDERSTAND",
      stem_html: "Câu hỏi Giáo lý cần Cha góp ý chỉnh sửa?",
      options: [
        { option_key: "A", content_html: "A", is_correct: true },
        { option_key: "B", content_html: "B", is_correct: false },
      ],
      submit_immediately: true,
    });
    const sub3 = (await approvalsRepo.listSubmissions()).find(
      (s) => s.id !== sub1.id && s.id !== sub2.id
    )!;
    sentEmails = [];

    // Step 1 advances to Priest -> Teacher MUST NOT receive final result email yet
    await reviewSubmission(leader, sub3.id, { action: "APPROVE" });
    expect(sentEmails.some((e) => e.to === "glv.a@church.org")).toBe(false);
    sentEmails = [];

    // Priest requests revision -> Teacher receives REVISION_REQUIRED email with guidance
    await reviewSubmission(priest, sub3.id, {
      action: "REQUEST_REVISION",
      reason: "Cần bổ sung trích dẫn Giáo lý Hội Thánh Công giáo số 1324.",
    });
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].to).toBe("glv.a@church.org");
    expect(sentEmails[0].text).toContain("Cần bổ sung trích dẫn Giáo lý Hội Thánh Công giáo số 1324.");
    expect(sentEmails[0].text).toContain("Câu hỏi của tôi");
  });

  it("4 & 5: aggregates multi-class batch accurately and displays pending count when partially processed", async () => {
    const { admin, teacherA, leader } = await seedActors();
    const clsTs1 = await createClass(admin, {
      code: "THEM_SUC_1",
      name: "Thêm sức 1",
      node_type: "CLASS",
      parent_id: "cls_sector_thieu",
    });
    const clsKt1 = await createClass(admin, {
      code: "KHAI_TAM_1",
      name: "Khai tâm 1",
      node_type: "CLASS",
      parent_id: "cls_sector_au",
    });
    const sub = await createSubject(admin, {
      code: "SH_MULTI",
      name: "Sinh hoạt Liên lớp",
      content_group: "GENERAL",
      class_ids: [clsTs1.id, clsKt1.id],
    });

    const batchId = "batch_2026_01";
    const q1 = await createQuestion(teacherA, {
      class_id: clsTs1.id,
      subject_id: sub.id,
      question_type: "SINGLE_CHOICE",
      difficulty_level: "REMEMBER",
      stem_html: "Câu 1 lớp Thêm sức 1?",
      options: [
        { option_key: "A", content_html: "A", is_correct: true },
        { option_key: "B", content_html: "B", is_correct: false },
      ],
    });
    const q2 = await createQuestion(teacherA, {
      class_id: clsKt1.id,
      subject_id: sub.id,
      question_type: "SINGLE_CHOICE",
      difficulty_level: "REMEMBER",
      stem_html: "Câu 2 lớp Khai tâm 1?",
      options: [
        { option_key: "A", content_html: "A", is_correct: true },
        { option_key: "B", content_html: "B", is_correct: false },
      ],
    });
    const q3 = await createQuestion(teacherA, {
      class_id: clsKt1.id,
      subject_id: sub.id,
      question_type: "SINGLE_CHOICE",
      difficulty_level: "REMEMBER",
      stem_html: "Câu 3 lớp Khai tâm 1 còn chờ duyệt?",
      options: [
        { option_key: "A", content_html: "A", is_correct: true },
        { option_key: "B", content_html: "B", is_correct: false },
      ],
    });

    const s1 = await submitQuestionForApproval(teacherA, q1.id, { batchImportId: batchId });
    const s2 = await submitQuestionForApproval(teacherA, q2.id, { batchImportId: batchId });
    await submitQuestionForApproval(teacherA, q3.id, { batchImportId: batchId });
    sentEmails = [];

    // Process 2 of 3 questions across 2 classes -> 1 remains PENDING
    await reviewSubmission(leader, s1.id, { action: "APPROVE" });
    sentEmails = [];
    await reviewSubmission(leader, s2.id, {
      action: "REJECT",
      reason: "Trùng lặp nội dung bài học trước.",
    });

    expect(sentEmails).toHaveLength(1);
    const bodyText = sentEmails[0].text;
    expect(bodyText).toContain("batch_2026_01");
    expect(bodyText).toContain("Tổng số câu đã xử lý: 2");
    expect(bodyText).toContain("Được duyệt: 1");
    expect(bodyText).toContain("Từ chối: 1");
    expect(bodyText).toContain("Còn chờ xử lý: 1");
    expect(bodyText).toContain("Thêm sức 1");
    expect(bodyText).toContain("Khai tâm 1");
  });

  it("6, 7, 8, 11, 12: invalid submitter email does not break approval, failed email can retry without duplicates, escalation sends no teacher result email, and QL-01/Snapshot stay intact", async () => {
    const { admin, teacherA, leader, priest } = await seedActors();
    const sub = await createSubject(admin, {
      code: "SH_SAFE",
      name: "Sinh hoạt An toàn",
      content_group: "GENERAL",
      class_ids: ["cls_sector_thieu"],
    });
    const topic = await createTopic(admin, {
      subject_id: sub.id,
      code: "CD_SAFE",
      name: "Chủ đề An toàn",
      content_group: "GENERAL",
    });

    // 11. Escalation to Priest MUST NOT send Teacher Result Email
    const qEsc = await createQuestion(teacherA, {
      class_id: "cls_sector_thieu",
      subject_id: sub.id,
      topic_id: topic.id,
      question_type: "SINGLE_CHOICE",
      difficulty_level: "REMEMBER",
      stem_html: "Câu hỏi chuyển cấp lên Cha?",
      options: [
        { option_key: "A", content_html: "Đúng", is_correct: true },
        { option_key: "B", content_html: "Sai", is_correct: false },
      ],
      submit_immediately: true,
    });
    const [subEsc] = await approvalsRepo.listSubmissions();
    sentEmails = [];

    await escalateSubmissionToPriest(leader, subEsc.id, {
      reason: "Cần Cha thẩm định thêm.",
    });
    // Only Priest gets escalation email; Teacher MUST NOT get a result email yet
    expect(sentEmails.every((e) => e.to === "cha@church.org")).toBe(true);
    expect(sentEmails.some((e) => e.to === "glv.a@church.org")).toBe(false);

    // 7 & 8. Priest approves while email provider fails -> approval still succeeds & retry sends once
    failProvider = true;
    sentEmails = [];
    const approvedRes = await reviewSubmission(priest, subEsc.id, {
      action: "APPROVE",
    });
    expect(approvedRes.finalApproved).toBe(true);
    expect((await questionsRepo.findQuestionById(qEsc.id))?.status).toBe("APPROVED");

    const failedNotif = (
      await approvalNotificationsRepo.listByApprovalRequest(subEsc.id)
    ).find((n) => n.notification_type === "TEACHER_APPROVAL_RESULT");
    expect(failedNotif?.status).toBe("FAILED");

    failProvider = false;
    const retried = await retryFailedApprovalNotification(admin, failedNotif!.id);
    expect(retried.status).toBe("SENT");
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].to).toBe("glv.a@church.org");

    // 8. Calling sendIdempotent again with same key does NOT send duplicate email
    const dup = await EmailNotificationService.sendIdempotent({
      approvalRequestId: subEsc.id,
      recipientUserId: teacherA.user.id,
      recipientEmail: teacherA.user.email,
      notificationType: "TEACHER_APPROVAL_RESULT",
      idempotencyKey: failedNotif!.idempotency_key,
      subject: "Dup",
      html: "<p>Dup</p>",
      text: "Dup",
    });
    expect(dup.deduplicated).toBe(true);
    expect(sentEmails).toHaveLength(1);

    // 6. Submitter with invalid email does NOT break approval workflow
    const badEmailUser = await usersRepo.create({
      email: "invalid-email-format",
      full_name: "GLV Email Lỗi",
      status: "ACTIVE",
      created_by: "system",
    });
    await rbacRepo.setUserRoles(badEmailUser.id, ["TEACHER_LEADER"], "system");
    await rbacRepo.setUserScopes(
      badEmailUser.id,
      [{ scope_type: "ALL", scope_id: "*", can_approve: false }],
      "system"
    );
    const badActor = (await loadActorContextByEmail("invalid-email-format"))!;
    const qBad = await createQuestion(badActor, {
      class_id: "cls_sector_thieu",
      subject_id: sub.id,
      question_type: "SINGLE_CHOICE",
      difficulty_level: "REMEMBER",
      stem_html: "Câu hỏi từ tài khoản email không hợp lệ?",
      options: [
        { option_key: "A", content_html: "Đúng", is_correct: true },
        { option_key: "B", content_html: "Sai", is_correct: false },
      ],
      submit_immediately: true,
    });
    const subBad = (await approvalsRepo.listSubmissions()).find(
      (s) => s.question_id === qBad.id
    )!;
    const resBad = await reviewSubmission(leader, subBad.id, { action: "APPROVE" });
    expect(resBad.finalApproved).toBe(true);
    expect((await questionsRepo.findQuestionById(qBad.id))?.status).toBe("APPROVED");

    // 12. QuestionVersions, QuestionApprovals & Exam Snapshot remain completely intact
    const bp = await createBlueprint(admin, {
      code: "MT_2WAY",
      title: "Ma trận kiểm tra Snapshot 2 chiều",
      class_id: "cls_sector_thieu",
      subject_id: sub.id,
      total_points: 10,
      duration_minutes: 15,
      items: [
        {
          topic_id: topic.id,
          difficulty_level: "REMEMBER",
          question_type: "SINGLE_CHOICE",
          question_count: 1,
          points_per_question: 10,
        },
      ],
    });
    await confirmBlueprint(admin, bp.id);
    const exam = await generateExam(admin, {
      blueprint_id: bp.id,
      class_id: "cls_sector_thieu",
      subject_id: sub.id,
      code: "DE_2WAY_01",
      title: "Đề kiểm tra Snapshot 2 chiều",
      exam_type: "QUIZ_15",
      duration_minutes: 15,
      variant_count: 1,
    });
    expect(exam.versions[0].questions[0].snapshot.stem_html).toBe(
      "Câu hỏi chuyển cấp lên Cha?"
    );
    expect((await getTableStore().getAll("QuestionApprovals")).length).toBeGreaterThanOrEqual(2);
  });
});

