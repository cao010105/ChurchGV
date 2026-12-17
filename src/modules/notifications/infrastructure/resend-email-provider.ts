import type {
  EmailMessage,
  EmailSendResult,
  IEmailProvider,
} from "../domain/types";
import { GmailSmtpEmailProvider } from "./gmail-smtp-provider";

/**
 * Resend REST API Adapter (server-side ONLY).
 * Uses EMAIL_API_KEY exclusively from process.env — never stored in Google Sheets or sent to frontend.
 */
export class ResendEmailProvider implements IEmailProvider {
  readonly name = "resend";

  constructor(private readonly apiKey: string) {}

  async send(message: EmailMessage): Promise<EmailSendResult> {
    if (!this.apiKey) {
      return {
        ok: false,
        provider: this.name,
        error: "Chưa cấu hình biến môi trường EMAIL_API_KEY trên máy chủ.",
      };
    }

    try {
      const headers: Record<string, string> = {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
      };
      if (message.idempotencyKey) {
        headers["Idempotency-Key"] = message.idempotencyKey.slice(0, 250);
      }

      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers,
        signal: AbortSignal.timeout(12_000),
        body: JSON.stringify({
          from: message.from,
          to: [message.to],
          subject: message.subject,
          html: message.html,
          text: message.text,
        }),
      });

      const body = (await res.json().catch(() => ({}))) as {
        id?: string;
        message?: string;
        error?: { message?: string };
      };

      if (!res.ok) {
        const safeErr =
          body.message ||
          body.error?.message ||
          `Nhà cung cấp Resend trả về mã lỗi ${res.status}.`;
        return {
          ok: false,
          provider: this.name,
          error: safeErr,
        };
      }

      return {
        ok: true,
        provider: this.name,
        messageId: body.id,
      };
    } catch (err) {
      return {
        ok: false,
        provider: this.name,
        error:
          err instanceof Error
            ? `Lỗi kết nối dịch vụ Email: ${err.message}`
            : "Lỗi kết nối dịch vụ Email không xác định.",
      };
    }
  }
}

/**
 * Safe unconfigured provider: explicitly reports FAILED without crashing approval flows
 * when EMAIL_API_KEY is missing in production, or succeeds deterministically in "mock" mode.
 */
export class UnconfiguredEmailProvider implements IEmailProvider {
  readonly name = "unconfigured";

  async send(): Promise<EmailSendResult> {
    return {
      ok: false,
      provider: this.name,
      error:
        "Chưa cấu hình dịch vụ gửi Email (EMAIL_API_KEY trống). Yêu cầu phê duyệt vẫn được lưu bình thường.",
    };
  }
}

export class EmailProviderFactory {
  static resolve(providerName?: string): IEmailProvider {
    const provider = (
      providerName ||
      process.env.EMAIL_PROVIDER ||
      "resend"
    )
      .trim()
      .toLowerCase();
    const apiKey = process.env.EMAIL_API_KEY?.trim() ?? "";
    const gmailUser = process.env.GMAIL_USER?.trim() ?? "";
    const gmailPass = process.env.GMAIL_APP_PASSWORD?.trim() ?? "";

    if (provider === "gmail" && gmailUser && gmailPass) {
      return new GmailSmtpEmailProvider(gmailUser, gmailPass);
    }

    if (provider === "resend" && apiKey) {
      return new ResendEmailProvider(apiKey);
    }

    // Convenience fallback: if gmail credentials exist even if env wasn't switched
    if (gmailUser && gmailPass) {
      return new GmailSmtpEmailProvider(gmailUser, gmailPass);
    }

    return new UnconfiguredEmailProvider();
  }
}

