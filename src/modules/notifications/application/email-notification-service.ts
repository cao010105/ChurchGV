import { settingsRepo } from "@/lib/db/repositories";
import { nowIso, safeJsonParse } from "@/lib/utils";
import type {
  ApprovalNotificationRecord,
  ApprovalNotificationType,
  EmailRuntimeConfig,
  IEmailProvider,
} from "../domain/types";
import { approvalNotificationsRepo } from "../infrastructure/notification-repositories";
import { EmailProviderFactory } from "../infrastructure/resend-email-provider";
import { ApprovalEmailTemplateService } from "./approval-email-template-service";

const RETRY_RATE_LIMIT_WINDOW_MS = 30_000;
const retryTimestamps = new Map<string, number>();

let testProviderOverride: IEmailProvider | null = null;

/** Used ONLY in automated tests to inject a deterministic email provider. */
export function setEmailProviderForTests(provider: IEmailProvider | null): void {
  testProviderOverride = provider;
  retryTimestamps.clear();
}

export interface DispatchEmailInput {
  approvalRequestId: string;
  recipientUserId: string;
  recipientEmail: string;
  notificationType: ApprovalNotificationType;
  idempotencyKey: string;
  subject: string;
  html: string;
  text: string;
}

export class EmailNotificationService {
  static async getRuntimeConfig(): Promise<EmailRuntimeConfig> {
    const settings = await settingsRepo.list();
    const byKey = new Map(settings.map((s) => [s.key, s.value_json]));

    const enabled = safeJsonParse<boolean>(
      byKey.get("email_notifications_enabled"),
      true
    );
    const provider = safeJsonParse<string>(
      byKey.get("email_provider"),
      process.env.EMAIL_PROVIDER?.trim() || "resend"
    );
    const from = safeJsonParse<string>(
      byKey.get("email_from"),
      process.env.EMAIL_FROM?.trim() || "CHURCH GV <no-reply@church-gv.org>"
    );
    const appBaseUrl =
      process.env.APP_BASE_URL?.trim() ||
      process.env.NEXTAUTH_URL?.trim() ||
      "https://church-gv.vercel.app";

    const gmailConfigured = Boolean(
      process.env.GMAIL_USER?.trim() && process.env.GMAIL_APP_PASSWORD?.trim()
    );
    const resendConfigured = Boolean(process.env.EMAIL_API_KEY?.trim());
    const apiKeyConfigured =
      provider === "gmail"
        ? gmailConfigured
        : resendConfigured || gmailConfigured;

    return {
      enabled,
      provider,
      from,
      appBaseUrl,
      apiKeyConfigured,
    };
  }

  private static resolveProvider(providerName: string): IEmailProvider {
    if (testProviderOverride) return testProviderOverride;
    return EmailProviderFactory.resolve(providerName);
  }

  /**
   * Idempotent email dispatch.
   * - Never sends duplicate emails for the same idempotencyKey if already SENT or SENDING.
   * - Never throws on provider failure (persists FAILED status so approval workflow never rolls back).
   */
  static async sendIdempotent(
    input: DispatchEmailInput
  ): Promise<{ record: ApprovalNotificationRecord; deduplicated: boolean }> {
    const existing = await approvalNotificationsRepo.findByIdempotencyKey(
      input.idempotencyKey
    );
    if (
      existing &&
      (existing.status === "SENT" || existing.status === "SENDING")
    ) {
      return { record: existing, deduplicated: true };
    }

    const config = await this.getRuntimeConfig();
    if (!config.enabled) {
      const record =
        existing ??
        (await approvalNotificationsRepo.create({
          approval_request_id: input.approvalRequestId,
          recipient_user_id: input.recipientUserId,
          recipient_email: input.recipientEmail,
          notification_type: input.notificationType,
          status: "FAILED",
          attempt_count: 0,
          last_error: "Thông báo Email đang tạm tắt trong Cài đặt hệ thống.",
          idempotency_key: input.idempotencyKey,
        }));
      return { record, deduplicated: false };
    }

    let record: ApprovalNotificationRecord;
    if (existing) {
      record =
        (await approvalNotificationsRepo.updateStatus(existing.id, {
          status: "RETRYING",
          attempt_count: existing.attempt_count + 1,
        })) ?? existing;
    } else {
      record = await approvalNotificationsRepo.create({
        approval_request_id: input.approvalRequestId,
        recipient_user_id: input.recipientUserId,
        recipient_email: input.recipientEmail,
        notification_type: input.notificationType,
        status: "SENDING",
        attempt_count: 1,
        last_error: "",
        idempotency_key: input.idempotencyKey,
      });
    }

    const provider = this.resolveProvider(config.provider);
    const result = await provider.send({
      to: input.recipientEmail,
      from: config.from,
      subject: input.subject,
      html: input.html,
      text: input.text,
      idempotencyKey: input.idempotencyKey,
    });

    if (result.ok) {
      const updated =
        (await approvalNotificationsRepo.updateStatus(record.id, {
          status: "SENT",
          last_error: "",
          sent_at: nowIso(),
        })) ?? record;
      return { record: updated, deduplicated: false };
    }

    const failed =
      (await approvalNotificationsRepo.updateStatus(record.id, {
        status: "FAILED",
        last_error: (result.error || "Gửi email thất bại.").slice(0, 500),
      })) ?? record;
    return { record: failed, deduplicated: false };
  }

  /**
   * Retries a single FAILED notification without creating any new approval request
   * or duplicate notification row. Rate-limited per notificationId.
   */
  static async retryNotification(
    notificationId: string,
    renderedEmail: { subject: string; html: string; text: string }
  ): Promise<ApprovalNotificationRecord> {
    const existing = await approvalNotificationsRepo.findById(notificationId);
    if (!existing) {
      throw new Error("Không tìm thấy bản ghi thông báo email cần gửi lại.");
    }
    if (existing.status === "SENT") {
      return existing;
    }

    const lastTry = retryTimestamps.get(notificationId) ?? 0;
    const now = Date.now();
    if (now - lastTry < RETRY_RATE_LIMIT_WINDOW_MS) {
      const waitSec = Math.ceil(
        (RETRY_RATE_LIMIT_WINDOW_MS - (now - lastTry)) / 1000
      );
      throw new Error(
        `Vui lòng đợi ${waitSec} giây trước khi gửi lại email này.`
      );
    }
    retryTimestamps.set(notificationId, now);

    const config = await this.getRuntimeConfig();
    const nextAttempt = existing.attempt_count + 1;
    await approvalNotificationsRepo.updateStatus(existing.id, {
      status: "RETRYING",
      attempt_count: nextAttempt,
    });

    const provider = this.resolveProvider(config.provider);
    const result = await provider.send({
      to: existing.recipient_email,
      from: config.from,
      subject: renderedEmail.subject,
      html: renderedEmail.html,
      text: renderedEmail.text,
      idempotencyKey: `${existing.idempotency_key}:retry:${nextAttempt}`,
    });

    if (result.ok) {
      return (
        (await approvalNotificationsRepo.updateStatus(existing.id, {
          status: "SENT",
          attempt_count: nextAttempt,
          last_error: "",
          sent_at: nowIso(),
        })) ?? existing
      );
    }

    return (
      (await approvalNotificationsRepo.updateStatus(existing.id, {
        status: "FAILED",
        attempt_count: nextAttempt,
        last_error: (result.error || "Gửi lại email thất bại.").slice(0, 500),
      })) ?? existing
    );
  }

  static async sendConnectionTest(
    recipientEmail: string
  ): Promise<{ ok: boolean; provider: string; error?: string }> {
    const config = await this.getRuntimeConfig();
    const provider = this.resolveProvider(config.provider);
    const tpl =
      ApprovalEmailTemplateService.renderConnectionTestEmail(recipientEmail);
    const res = await provider.send({
      to: recipientEmail,
      from: config.from,
      subject: tpl.subject,
      html: tpl.html,
      text: tpl.text,
    });
    return { ok: res.ok, provider: res.provider, error: res.error };
  }

  static async getLogsAndStats(limit = 100) {
    const logs = await approvalNotificationsRepo.listRecent(limit);
    const stats = {
      total: logs.length,
      sent: logs.filter((l) => l.status === "SENT").length,
      failed: logs.filter((l) => l.status === "FAILED").length,
      pending: logs.filter(
        (l) =>
          l.status === "PENDING" ||
          l.status === "SENDING" ||
          l.status === "RETRYING"
      ).length,
    };
    return { logs, stats };
  }
}

