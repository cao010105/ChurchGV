import { beforeEach, describe, expect, it } from "vitest";
import { getTableStore, setTableStoreForTests } from "@/lib/db";
import { MemoryTableStore } from "@/lib/db/memory-store";
import {
  ApprovalEmailTemplateService,
  escapeHtml,
} from "@/modules/notifications/application/approval-email-template-service";
import {
  EmailNotificationService,
  setEmailProviderForTests,
} from "@/modules/notifications/application/email-notification-service";
import { approvalEscalationsRepo } from "@/modules/notifications/infrastructure/notification-repositories";
import type { EmailMessage, IEmailProvider } from "@/modules/notifications/domain/types";

describe("Phase B – Email Infrastructure, Templates, Idempotency & Immutability", () => {
  beforeEach(() => {
    setTableStoreForTests(new MemoryTableStore({ seed: true }));
    setEmailProviderForTests(null);
  });

  it("escapes HTML injection and builds official HTTPS approval links without tokens", () => {
    const tpl = ApprovalEmailTemplateService.renderSeniorLeaderPendingEmail({
      submissionId: "subm_123",
      questionCode: "NHCH-001",
      questionContent: `<script>alert("xss")</script>Chúa Giêsu dạy gì về bác ái?`,
      departmentName: "Ngành Thiếu",
      className: "Thêm sức 1",
      subjectName: "Giáo lý",
      topicName: "Đức Ái",
      submitterName: `<b>Thầy A</b>`,
      submittedAt: "2026-12-17 09:00",
      questionTypeLabel: "Trắc nghiệm 1 đáp án",
      appBaseUrl: "https://church-gv.vercel.app",
    });

    expect(tpl.subject).toBe("[CHURCH GV] Có câu hỏi mới cần phê duyệt");
    expect(tpl.html).not.toContain("<script>");
    expect(tpl.html).toContain(escapeHtml("<b>Thầy A</b>"));
    expect(tpl.html).toContain(
      "https://church-gv.vercel.app/approvals?submissionId=subm_123"
    );
    expect(tpl.html).not.toContain("token=");
    expect(tpl.text).toContain("NHCH-001");
  });

  it("prevents duplicate emails via idempotency_key and supports safe retry after failure", async () => {
    const sentMessages: EmailMessage[] = [];
    let shouldFail = false;

    const fakeProvider: IEmailProvider = {
      name: "fake-resend",
      async send(msg) {
        sentMessages.push(msg);
        if (shouldFail) {
          return { ok: false, provider: "fake-resend", error: "SMTP 503" };
        }
        return { ok: true, provider: "fake-resend", messageId: "msg_1" };
      },
    };
    setEmailProviderForTests(fakeProvider);

    // 1. First send succeeds
    const first = await EmailNotificationService.sendIdempotent({
      approvalRequestId: "subm_1",
      recipientUserId: "usr_leader",
      recipientEmail: "leader@church.org",
      notificationType: "APPROVAL_PENDING_SENIOR_LEADER",
      idempotencyKey: "pending:subm_1:usr_leader",
      subject: "Test",
      html: "<p>Hello</p>",
      text: "Hello",
    });
    expect(first.deduplicated).toBe(false);
    expect(first.record.status).toBe("SENT");
    expect(sentMessages).toHaveLength(1);

    // 2. Second call with same idempotencyKey MUST NOT send again
    const second = await EmailNotificationService.sendIdempotent({
      approvalRequestId: "subm_1",
      recipientUserId: "usr_leader",
      recipientEmail: "leader@church.org",
      notificationType: "APPROVAL_PENDING_SENIOR_LEADER",
      idempotencyKey: "pending:subm_1:usr_leader",
      subject: "Test",
      html: "<p>Hello</p>",
      text: "Hello",
    });
    expect(second.deduplicated).toBe(true);
    expect(sentMessages).toHaveLength(1);

    // 3. Failure persists FAILED status without throwing, then retry succeeds on same record
    shouldFail = true;
    const failed = await EmailNotificationService.sendIdempotent({
      approvalRequestId: "subm_2",
      recipientUserId: "usr_priest",
      recipientEmail: "priest@church.org",
      notificationType: "APPROVAL_ESCALATED_TO_PRIEST",
      idempotencyKey: "escalate:subm_2:usr_priest",
      subject: "Escalated",
      html: "<p>Escalated</p>",
      text: "Escalated",
    });
    expect(failed.record.status).toBe("FAILED");
    expect(failed.record.attempt_count).toBe(1);

    shouldFail = false;
    const retried = await EmailNotificationService.retryNotification(
      failed.record.id,
      { subject: "Escalated", html: "<p>Escalated</p>", text: "Escalated" }
    );
    expect(retried.id).toBe(failed.record.id);
    expect(retried.status).toBe("SENT");
    expect(retried.attempt_count).toBe(2);
  });

  it("enforces immutability on ApprovalEscalations", async () => {
    const esc = await approvalEscalationsRepo.create({
      question_id: "q_1",
      submission_id: "subm_1",
      from_approver_id: "usr_leader",
      to_approval_level: "PRIEST_APPROVER",
      reason: "Cần Cha thẩm định giáo lý.",
    });

    await expect(
      getTableStore().deleteById("ApprovalEscalations", esc.id)
    ).rejects.toThrowError(/Immutable/i);
  });
});

