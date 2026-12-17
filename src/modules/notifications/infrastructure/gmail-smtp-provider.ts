import nodemailer from "nodemailer";
import type {
  EmailMessage,
  EmailSendResult,
  IEmailProvider,
} from "../domain/types";

/**
 * Gmail SMTP Email Provider Adapter (server-side ONLY).
 * Uses GMAIL_USER and GMAIL_APP_PASSWORD exclusively from process.env.
 * Free up to 500 emails/day to any recipient without needing a custom domain.
 */
export class GmailSmtpEmailProvider implements IEmailProvider {
  readonly name = "gmail";

  constructor(
    private readonly gmailUser: string,
    private readonly gmailAppPassword: string
  ) {}

  async send(message: EmailMessage): Promise<EmailSendResult> {
    if (!this.gmailUser || !this.gmailAppPassword) {
      return {
        ok: false,
        provider: this.name,
        error:
          "Chưa cấu hình biến môi trường GMAIL_USER hoặc GMAIL_APP_PASSWORD trên máy chủ.",
      };
    }

    try {
      const cleanPass = this.gmailAppPassword.replace(/\s+/g, "");
      const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: {
          user: this.gmailUser,
          pass: cleanPass,
        },
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 15_000,
      });

      const fromAddress = message.from.includes(this.gmailUser)
        ? message.from
        : `CHURCH GV <${this.gmailUser}>`;

      const info = await transporter.sendMail({
        from: fromAddress,
        to: message.to,
        subject: message.subject,
        html: message.html,
        text: message.text,
      });

      return {
        ok: true,
        provider: this.name,
        messageId: info.messageId,
      };
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : "Lỗi kết nối Gmail SMTP không xác định.";
      return {
        ok: false,
        provider: this.name,
        error: `Lỗi Gmail SMTP: ${msg}`,
      };
    }
  }
}

