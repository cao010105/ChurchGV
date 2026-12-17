import { getTableStore } from "@/lib/db";
import type { RowObject } from "@/lib/db/store";
import { createId, nowIso, toNumber } from "@/lib/utils";
import type {
  ApprovalEscalationRecord,
  ApprovalLevel,
  ApprovalNotificationRecord,
  ApprovalNotificationStatus,
  ApprovalNotificationType,
  EscalationStatus,
} from "../domain/types";

function parseEscalation(r: RowObject): ApprovalEscalationRecord {
  return {
    id: r.id,
    question_id: r.question_id,
    submission_id: r.submission_id,
    from_approver_id: r.from_approver_id,
    to_approval_level: (r.to_approval_level ||
      "PRIEST_APPROVER") as ApprovalLevel,
    reason: r.reason || "",
    status: (r.status || "OPEN") as EscalationStatus,
    created_at: r.created_at,
    resolved_at: r.resolved_at || "",
    resolved_by: r.resolved_by || "",
  };
}

function parseNotification(r: RowObject): ApprovalNotificationRecord {
  return {
    id: r.id,
    approval_request_id: r.approval_request_id,
    recipient_user_id: r.recipient_user_id || "",
    recipient_email: r.recipient_email || "",
    notification_type: (r.notification_type ||
      "APPROVAL_PENDING_SENIOR_LEADER") as ApprovalNotificationType,
    status: (r.status || "PENDING") as ApprovalNotificationStatus,
    attempt_count: toNumber(r.attempt_count, 0),
    last_error: r.last_error || "",
    sent_at: r.sent_at || "",
    created_at: r.created_at,
    idempotency_key: r.idempotency_key || "",
  };
}

export const approvalEscalationsRepo = {
  async list(): Promise<ApprovalEscalationRecord[]> {
    const rows = await getTableStore().getAll("ApprovalEscalations");
    return rows
      .map(parseEscalation)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  async findById(id: string): Promise<ApprovalEscalationRecord | null> {
    const row = await getTableStore().findById("ApprovalEscalations", id);
    return row ? parseEscalation(row) : null;
  },

  async listBySubmission(
    submissionId: string
  ): Promise<ApprovalEscalationRecord[]> {
    const all = await this.list();
    return all.filter((e) => e.submission_id === submissionId);
  },

  async findOpenBySubmission(
    submissionId: string
  ): Promise<ApprovalEscalationRecord | null> {
    const all = await this.listBySubmission(submissionId);
    return all.find((e) => e.status === "OPEN") ?? null;
  },

  async create(input: {
    question_id: string;
    submission_id: string;
    from_approver_id: string;
    to_approval_level: ApprovalLevel;
    reason: string;
  }): Promise<ApprovalEscalationRecord> {
    const saved = await getTableStore().insert("ApprovalEscalations", {
      id: createId("esc"),
      question_id: input.question_id,
      submission_id: input.submission_id,
      from_approver_id: input.from_approver_id,
      to_approval_level: input.to_approval_level,
      reason: input.reason.trim(),
      status: "OPEN",
      created_at: nowIso(),
      resolved_at: "",
      resolved_by: "",
    });
    return parseEscalation(saved);
  },

  async resolveBySubmission(
    submissionId: string,
    resolvedBy: string
  ): Promise<void> {
    const openItems = (await this.listBySubmission(submissionId)).filter(
      (e) => e.status === "OPEN"
    );
    const ts = nowIso();
    for (const item of openItems) {
      await getTableStore().updateById("ApprovalEscalations", item.id, {
        status: "RESOLVED",
        resolved_at: ts,
        resolved_by: resolvedBy,
      });
    }
  },
};

export const approvalNotificationsRepo = {
  async listRecent(limit = 200): Promise<ApprovalNotificationRecord[]> {
    const rows = await getTableStore().getAll("ApprovalNotifications");
    return rows
      .map(parseNotification)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, limit);
  },

  async findById(id: string): Promise<ApprovalNotificationRecord | null> {
    const row = await getTableStore().findById("ApprovalNotifications", id);
    return row ? parseNotification(row) : null;
  },

  async findByIdempotencyKey(
    key: string
  ): Promise<ApprovalNotificationRecord | null> {
    if (!key) return null;
    const rows = await getTableStore().getAll("ApprovalNotifications");
    const found = rows.find((r) => r.idempotency_key === key);
    return found ? parseNotification(found) : null;
  },

  async listByApprovalRequest(
    approvalRequestId: string
  ): Promise<ApprovalNotificationRecord[]> {
    const rows = await getTableStore().getAll("ApprovalNotifications");
    return rows
      .map(parseNotification)
      .filter((n) => n.approval_request_id === approvalRequestId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  async create(input: {
    approval_request_id: string;
    recipient_user_id: string;
    recipient_email: string;
    notification_type: ApprovalNotificationType;
    status: ApprovalNotificationStatus;
    attempt_count?: number;
    last_error?: string;
    sent_at?: string;
    idempotency_key: string;
  }): Promise<ApprovalNotificationRecord> {
    const saved = await getTableStore().insert("ApprovalNotifications", {
      id: createId("anf"),
      approval_request_id: input.approval_request_id,
      recipient_user_id: input.recipient_user_id,
      recipient_email: input.recipient_email,
      notification_type: input.notification_type,
      status: input.status,
      attempt_count: String(input.attempt_count ?? 0),
      last_error: input.last_error ?? "",
      sent_at: input.sent_at ?? "",
      created_at: nowIso(),
      idempotency_key: input.idempotency_key,
    });
    return parseNotification(saved);
  },

  async updateStatus(
    id: string,
    patch: {
      status: ApprovalNotificationStatus;
      attempt_count?: number;
      last_error?: string;
      sent_at?: string;
    }
  ): Promise<ApprovalNotificationRecord | null> {
    const updatePayload: Partial<RowObject> = { status: patch.status };
    if (patch.attempt_count !== undefined) {
      updatePayload.attempt_count = String(patch.attempt_count);
    }
    if (patch.last_error !== undefined) {
      updatePayload.last_error = patch.last_error;
    }
    if (patch.sent_at !== undefined) {
      updatePayload.sent_at = patch.sent_at;
    }
    const updated = await getTableStore().updateById(
      "ApprovalNotifications",
      id,
      updatePayload
    );
    return updated ? parseNotification(updated) : null;
  },
};

