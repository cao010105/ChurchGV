import { beforeEach, describe, expect, it } from "vitest";
import { getTableStore, setTableStoreForTests } from "@/lib/db";
import { MemoryTableStore } from "@/lib/db/memory-store";
import { rbacRepo, usersRepo } from "@/lib/db/repositories";
import { approvalsRepo, questionsRepo } from "@/lib/db/question-repositories";
import { loadActorContextByEmail } from "@/lib/rbac/authorization";
import { createSubject } from "@/lib/services/subject-service";
import { createQuestion } from "@/lib/services/question-service";
import { reviewSubmission } from "@/lib/services/approval-service";
import { createTopic } from "@/lib/services/curriculum-service";
import { createBlueprint, confirmBlueprint } from "@/lib/services/blueprint-service";
import { generateExam } from "@/lib/services/exam-generator-service";
import {
  EmailNotificationService,
  setEmailProviderForTests,
} from "@/modules/notifications/application/email-notification-service";
import {
  escalateSubmissionToPriest,
  listEscalatedApprovalsForPriest,
  retryFailedApprovalNotification,
} from "@/modules/notifications/application/escalation-service";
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

  const teacherU = await usersRepo.create({
    email: "teacher@church.org",
    full_name: "Giáo lý viên A",
    status: "ACTIVE",
    created_by: "system",
  });
  await rbacRepo.setUserRoles(teacherU.id, ["TEACHER_LEADER"], "system");
  await rbacRepo.setUserScopes(
    teacherU.id,
    [{ scope_type: "ALL", scope_id: "*", can_approve: false }],
    "system"
  );

  // Eligible Senior Leader scoped to Ngành Thiếu (cls_sector_thieu)
  const leaderThieuU = await usersRepo.create({
    email: "leader.thieu@church.org",
    full_name: "Huynh trưởng Thiếu",
    status: "ACTIVE",
    created_by: "system",
  });
  await rbacRepo.setUserRoles(leaderThieuU.id, ["SENIOR_LEADER_APPROVER"], "system");
  await rbacRepo.setUserScopes(
    leaderThieuU.id,
    [{ scope_type: "CLASS", scope_id: "cls_sector_thieu", can_approve: true }],
    "system"
  );

  // Out-of-scope Senior Leader scoped ONLY to Ngành Chiên (cls_sector_chien)
  const leaderChienU = await usersRepo.create({
    email: "leader.chien@church.org",
    full_name: "Huynh trưởng Chiên",
    status: "ACTIVE",
    created_by: "system",
  });
  await rbacRepo.setUserRoles(leaderChienU.id, ["SENIOR_LEADER_APPROVER"], "system");
  await rbacRepo.setUserScopes(
    leaderChienU.id,
    [{ scope_type: "CLASS", scope_id: "cls_sector_chien", can_approve: true }],
    "system"
  );

  // Suspended Senior Leader (MUST NEVER receive emails)
  const suspendedLeaderU = await usersRepo.create({
    email: "leader.suspended@church.org",
    full_name: "Huynh trưởng bị khóa",
    status: "SUSPENDED",
    created_by: "system",
  });
  await rbacRepo.setUserRoles(suspendedLeaderU.id, ["SENIOR_LEADER_APPROVER"], "system");
  await rbacRepo.setUserScopes(
    suspendedLeaderU.id,
    [{ scope_type: "ALL", scope_id: "*", can_approve: true }],
    "system"
  );

  // Viewer with no approval permission (MUST NEVER receive emails)
  const viewerU = await usersRepo.create({
    email: "viewer@church.org",
    full_name: "Người xem",
    status: "ACTIVE",
    created_by: "system",
  });
  await rbacRepo.setUserRoles(viewerU.id, ["VIEWER"], "system");

  // Active Priest Approver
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
    teacher: (await loadActorContextByEmail("teacher@church.org"))!,
    leaderThieu: (await loadActorContextByEmail("leader.thieu@church.org"))!,
    leaderChien: (await loadActorContextByEmail("leader.chien@church.org"))!,
    priest: (await loadActorContextByEmail("cha@church.org"))!,
    viewer: (await loadActorContextByEmail("viewer@church.org"))!,
  };
}

describe("Approval Email Notification & Escalation to Priest (QL-01)", () => {
  let sentEmails: EmailMessage[];
  let failProvider: boolean;

  beforeEach(() => {
    setTableStoreForTests(new MemoryTableStore({ seed: true }));
    sentEmails = [];
    failProvider = false;
    const mockProvider: IEmailProvider = {
      name: "test-resend",
      async send(msg) {
        if (failProvider) {
          return { ok: false, provider: "test-resend", error: "Provider 503" };
        }
        sentEmails.push(msg);
        return { ok: true, provider: "test-resend", messageId: `m_${sentEmails.length}` };
      },
    };
    setEmailProviderForTests(mockProvider);
  });

  it("1-4 & 10: sends PENDING email ONLY to eligible in-scope ACTIVE SENIOR_LEADER_APPROVER and never auto-approves", async () => {
    const { admin, teacher } = await seedActors();
    const sub = await createSubject(admin, {
      code: "SH_THIEU",
      name: "Sinh hoạt Thiếu",
      content_group: "GENERAL",
      class_ids: ["cls_sector_thieu"],
    });

    const q = await createQuestion(teacher, {
      class_id: "cls_sector_thieu",
      subject_id: sub.id,
      question_type: "SINGLE_CHOICE",
      difficulty_level: "REMEMBER",
      stem_html: "Khẩu hiệu ngành Thiếu là gì?",
      options: [
        { option_key: "A", content_html: "Hy sinh", is_correct: true },
        { option_key: "B", content_html: "Cầu nguyện", is_correct: false },
      ],
      submit_immediately: true,
    });

    // Only leader.thieu@church.org receives the email
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].to).toBe("leader.thieu@church.org");
    expect(sentEmails[0].subject).toBe("[CHURCH GV] Có câu hỏi mới cần phê duyệt");
    expect(sentEmails.some((e) => e.to === "leader.chien@church.org")).toBe(false);
    expect(sentEmails.some((e) => e.to === "leader.suspended@church.org")).toBe(false);
    expect(sentEmails.some((e) => e.to === "viewer@church.org")).toBe(false);
    expect(sentEmails.some((e) => e.to === "teacher@church.org")).toBe(false);

    // 10. Question remains strictly PENDING (email NEVER auto-approves)
    const freshQ = await questionsRepo.findQuestionById(q.id);
    expect(freshQ?.status).toBe("PENDING");
  });

  it("5-9 & 14: Senior Leader escalates in-scope question with mandatory reason, sends email to Priest, blocks out-of-scope & non-Priest access, and protects escalation immutability", async () => {
    const { admin, teacher, leaderThieu, leaderChien, priest, viewer } =
      await seedActors();
    const sub = await createSubject(admin, {
      code: "GL_THIEU",
      name: "Giáo lý Thiếu",
      content_group: "DOCTRINE",
      class_ids: ["cls_sector_thieu"],
    });

    const q = await createQuestion(teacher, {
      class_id: "cls_sector_thieu",
      subject_id: sub.id,
      question_type: "SINGLE_CHOICE",
      difficulty_level: "UNDERSTAND",
      stem_html: "Bí tích Thánh Thể được Chúa Giêsu lập vào lúc nào?",
      options: [
        { option_key: "A", content_html: "Bữa Tiệc Ly", is_correct: true },
        { option_key: "B", content_html: "Lễ Ngũ Tuần", is_correct: false },
      ],
      submit_immediately: true,
    });
    const [submission] = await approvalsRepo.listSubmissions();
    sentEmails = [];

    // 7. Reason is mandatory
    await expect(
      escalateSubmissionToPriest(leaderThieu, submission.id, { reason: "" })
    ).rejects.toThrow();

    // 6. Out-of-scope Senior Leader CANNOT escalate
    await expect(
      escalateSubmissionToPriest(leaderChien, submission.id, {
        reason: "Câu hỏi khó cần Cha thẩm định.",
      })
    ).rejects.toThrowError(/ngoài phạm vi/i);

    // 5 & 8. In-scope Senior Leader escalates -> sends email strictly to Priest
    const { escalation } = await escalateSubmissionToPriest(
      leaderThieu,
      submission.id,
      { reason: "Nội dung liên quan đến giáo lý, cần Cha thẩm định chính xác." }
    );
    expect(escalation.status).toBe("OPEN");
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].to).toBe("cha@church.org");
    expect(sentEmails[0].subject).toBe(
      "[CHURCH GV] Yêu cầu phê duyệt cấp cao – Câu hỏi cần Cha xem xét"
    );

    // Escalation is NOT approval
    const qAfterEsc = await questionsRepo.findQuestionById(q.id);
    expect(qAfterEsc?.status).toBe("PENDING");

    // 9. Non-PRIEST_APPROVER cannot access Priest escalated list
    await expect(
      listEscalatedApprovalsForPriest(leaderThieu)
    ).rejects.toThrowError(/Cha phê duyệt/i);
    await expect(
      listEscalatedApprovalsForPriest(viewer)
    ).rejects.toThrow();

    // Priest CAN see and approve the escalated question
    const priestItems = await listEscalatedApprovalsForPriest(priest);
    expect(priestItems).toHaveLength(1);
    expect(priestItems[0].escalation.reason).toContain("giáo lý");

    // 14. Escalation record is immutable (cannot be deleted)
    await expect(
      getTableStore().deleteById("ApprovalEscalations", escalation.id)
    ).rejects.toThrowError(/Immutable/i);
  });

  it("11-13: failed email does not rollback submission, retry does not duplicate approval request or emails", async () => {
    const { admin, teacher } = await seedActors();
    const sub = await createSubject(admin, {
      code: "SH_FAIL",
      name: "Sinh hoạt Fail Test",
      content_group: "GENERAL",
      class_ids: ["cls_sector_thieu"],
    });

    // Simulate email provider outage
    failProvider = true;
    const q = await createQuestion(teacher, {
      class_id: "cls_sector_thieu",
      subject_id: sub.id,
      question_type: "SINGLE_CHOICE",
      difficulty_level: "REMEMBER",
      stem_html: "Câu hỏi khi email lỗi tạm thời?",
      options: [
        { option_key: "A", content_html: "Đúng", is_correct: true },
        { option_key: "B", content_html: "Sai", is_correct: false },
      ],
      submit_immediately: true,
    });

    // 11. Submission still succeeded despite email failure
    const subs = await approvalsRepo.listSubmissions();
    expect(subs).toHaveLength(1);
    expect(subs[0].question_id).toBe(q.id);
    expect(subs[0].status).toBe("PENDING");

    const notifs = await approvalNotificationsRepo.listByApprovalRequest(subs[0].id);
    expect(notifs).toHaveLength(1);
    expect(notifs[0].status).toBe("FAILED");

    // 12. Admin retries failed email -> succeeds without creating any new submission
    failProvider = false;
    const retried = await retryFailedApprovalNotification(admin, notifs[0].id);
    expect(retried.status).toBe("SENT");
    expect(sentEmails).toHaveLength(1);
    expect((await approvalsRepo.listSubmissions())).toHaveLength(1);

    // 13. Repeating sendIdempotent with same key does NOT send duplicate email
    const dup = await EmailNotificationService.sendIdempotent({
      approvalRequestId: subs[0].id,
      recipientUserId: notifs[0].recipient_user_id,
      recipientEmail: notifs[0].recipient_email,
      notificationType: "APPROVAL_PENDING_SENIOR_LEADER",
      idempotencyKey: notifs[0].idempotency_key,
      subject: "Dup",
      html: "<p>Dup</p>",
      text: "Dup",
    });
    expect(dup.deduplicated).toBe(true);
    expect(sentEmails).toHaveLength(1);
  });

  it("15-17: preserves 2-step DOCTRINE/BIBLE/THEOLOGY approval, blocks escalating APPROVED questions, and keeps Exam Snapshots intact", async () => {
    const { admin, teacher, leaderThieu, priest } = await seedActors();
    const sub = await createSubject(admin, {
      code: "KT_THIEU",
      name: "Kinh Thánh Thiếu",
      content_group: "BIBLE",
      class_ids: ["cls_sector_thieu"],
    });
    const topic = await createTopic(admin, {
      subject_id: sub.id,
      code: "CD_KT_1",
      name: "Tin Mừng Nhất Lãm",
      content_group: "BIBLE",
    });

    const q = await createQuestion(teacher, {
      class_id: "cls_sector_thieu",
      subject_id: sub.id,
      topic_id: topic.id,
      question_type: "SINGLE_CHOICE",
      difficulty_level: "REMEMBER",
      stem_html: "Có bao nhiêu sách Tin Mừng?",
      options: [
        { option_key: "A", content_html: "4 sách", is_correct: true },
        { option_key: "B", content_html: "3 sách", is_correct: false },
      ],
      submit_immediately: true,
    });
    const [submission] = await approvalsRepo.listSubmissions();

    // 15. Step 1 approval by Senior Leader advances BIBLE question to Step 2 (NOT final approved)
    const step1 = await reviewSubmission(leaderThieu, submission.id, {
      action: "APPROVE",
    });
    expect(step1.finalApproved).toBe(false);
    expect(step1.statusAfter).toBe("PENDING:STEP_2_PRIEST");

    // Step 2 approval by Priest finalizes it
    const step2 = await reviewSubmission(priest, submission.id, {
      action: "APPROVE",
    });
    expect(step2.finalApproved).toBe(true);

    // 16. Already APPROVED submission CANNOT be escalated
    await expect(
      escalateSubmissionToPriest(leaderThieu, submission.id, {
        reason: "Thử chuyển cấp sau khi đã duyệt",
      })
    ).rejects.toThrowError(/chờ phê duyệt/i);

    // 17. Exam Snapshot remains completely intact
    const bp = await createBlueprint(admin, {
      code: "MT_SNAP",
      title: "Ma trận kiểm tra Snapshot",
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
      code: "DE_SNAP_01",
      title: "Đề kiểm tra Snapshot",
      exam_type: "QUIZ_15",
      duration_minutes: 15,
      variant_count: 1,
    });
    expect(exam.versions[0].questions[0].snapshot.stem_html).toBe(
      "Có bao nhiêu sách Tin Mừng?"
    );
    expect(q.id).toBeTruthy();
  });
});
