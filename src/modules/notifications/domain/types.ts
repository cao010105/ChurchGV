export type ApprovalLevel = "SENIOR_LEADER_APPROVER" | "PRIEST_APPROVER";

export type ApprovalNotificationStatus =
  | "PENDING"
  | "SENDING"
  | "SENT"
  | "FAILED"
  | "RETRYING";

export type ApprovalNotificationType =
  | "APPROVAL_PENDING_SENIOR_LEADER"
  | "APPROVAL_ESCALATED_TO_PRIEST"
  | "APPROVAL_STEP2_PRIEST"
  | "TEACHER_APPROVAL_RESULT"
  | "ADMIN_NO_RECIPIENT_WARNING"
  | "EMAIL_CONNECTION_TEST";

export type EscalationStatus = "OPEN" | "RESOLVED";

export interface ApprovalEscalationRecord {
  id: string;
  question_id: string;
  submission_id: string;
  from_approver_id: string;
  to_approval_level: ApprovalLevel;
  reason: string;
  status: EscalationStatus;
  created_at: string;
  resolved_at: string;
  resolved_by: string;
}

export interface ApprovalNotificationRecord {
  id: string;
  approval_request_id: string;
  recipient_user_id: string;
  recipient_email: string;
  notification_type: ApprovalNotificationType;
  status: ApprovalNotificationStatus;
  attempt_count: number;
  last_error: string;
  sent_at: string;
  created_at: string;
  idempotency_key: string;
}

export interface EmailMessage {
  to: string;
  from: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey?: string;
}

export interface EmailSendResult {
  ok: boolean;
  provider: string;
  messageId?: string;
  error?: string;
}

export interface IEmailProvider {
  readonly name: string;
  send(message: EmailMessage): Promise<EmailSendResult>;
}

export interface EmailRuntimeConfig {
  enabled: boolean;
  provider: string;
  from: string;
  appBaseUrl: string;
  apiKeyConfigured: boolean;
}

export interface ResolvedRecipient {
  userId: string;
  fullName: string;
  email: string;
  roles: string[];
}

