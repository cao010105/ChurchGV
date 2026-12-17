import { z } from "zod";
import { logAudit } from "@/lib/audit/logger";
import {
  classesRepo,
  subjectsRepo,
  usersRepo,
} from "@/lib/db/repositories";
import { curriculumRepo } from "@/lib/db/curriculum-repositories";
import {
  approvalsRepo,
  notificationsRepo,
  questionsRepo,
} from "@/lib/db/question-repositories";
import {
  assertNotSelfApproval,
  assertPermission,
  AuthorizationError,
  canAccessScope,
} from "@/lib/rbac/authorization";
import { QUESTION_TYPE_LABELS } from "@/lib/question-labels";
import { safeJsonParse } from "@/lib/utils";
import type {
  ActorContext,
  ApprovalPolicyRecord,
  QuestionApprovalRecord,
  QuestionOptionRecord,
  QuestionRecord,
  QuestionSubmissionRecord,
  QuestionVersionRecord,
  RoleCode,
} from "@/types/domain";
import type {
  ApprovalEscalationRecord,
  ApprovalNotificationRecord,
} from "../domain/types";
import {
  approvalEscalationsRepo,
  approvalNotificationsRepo,
} from "../infrastructure/notification-repositories";
import { ApprovalEmailTemplateService } from "./approval-email-template-service";
import {
  recordNoRecipientWarning,
  resolveApprovalRecipients,
} from "./approval-recipient-resolver";
import { EmailNotificationService } from "./email-notification-service";
import { buildTeacherApprovalResultEmail } from "./teacher-result-email-service";

export const ESCALATION_SUGGESTED_REASONS = [
  "Câu hỏi khó, cần thẩm định chuyên môn.",
  "Nội dung liên quan đến giáo lý, thần học hoặc Kinh Thánh.",
  "Cần Cha xem xét để bảo đảm tính chính xác.",
  "Huynh trưởng bận, chưa thể xử lý.",
  "Lý do khác",
] as const;

export const escalateSubmissionSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, "Vui lòng nhập lý do chuyển lên Cha (tối thiểu 5 ký tự).")
    .max(1000, "Lý do chuyển cấp tối đa 1000 ký tự."),
});

export interface EscalatedApprovalItem {
  escalation: ApprovalEscalationRecord;
  submission: QuestionSubmissionRecord;
  question: QuestionRecord;
  version: QuestionVersionRecord;
  options: QuestionOptionRecord[];
  step1History: Array<QuestionApprovalRecord & { reviewer_name: string }>;
  notifications: ApprovalNotificationRecord[];
  department_id: string;
  department_name: string;
  class_name: string;
  subject_name: string;
  topic_name: string;
  creator_name: string;
  escalator_name: string;
  can_actor_review: boolean;
  cannot_review_reason?: string;
}

async function resolveQuestionContextMeta(question: QuestionRecord) {
  const [classes, subjects, topics] = await Promise.all([
    classesRepo.list(),
    subjectsRepo.list(),
    curriculumRepo.listTopics(),
  ]);
  const cls = classes.find((c) => c.id === question.class_id);
  const dept = cls?.parent_id
    ? classes.find((c) => c.id === cls.parent_id)
    : cls?.node_type === "SECTOR"
      ? cls
      : undefined;
  const subject = subjects.find((s) => s.id === question.subject_id);
  const topic = question.topic_id
    ? topics.find((t) => t.id === question.topic_id)
    : undefined;

  return {
    departmentId: dept?.id ?? "",
    departmentName: dept?.name ?? "Chưa phân ngành",
    className: cls?.name ?? question.class_id,
    subjectName: subject?.name ?? question.subject_id,
    topicName: topic?.name ?? "",
    parentSectorId: cls?.parent_id || undefined,
  };
}

function formatViTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      hour12: false,
    });
  } catch {
    return iso;
  }
}

/**
 * Dispatches idempotent email notifications to eligible SENIOR_LEADER_APPROVER users
 * when a teacher submits a question (PENDING).
 * Non-blocking: email failure NEVER rolls back the question submission.
 */
export async function dispatchSeniorLeaderPendingEmails(params: {
  submission: QuestionSubmissionRecord;
  question: QuestionRecord;
  version: QuestionVersionRecord;
  submitter: { id: string; fullName: string; email: string };
}): Promise<ApprovalNotificationRecord[]> {
  try {
    const recipients = await resolveApprovalRecipients(
      params.question,
      "SENIOR_LEADER_APPROVER",
      { excludeUserIds: [params.submitter.id] }
    );

    if (recipients.length === 0) {
      await recordNoRecipientWarning({
        question: params.question,
        submissionId: params.submission.id,
        approvalLevel: "SENIOR_LEADER_APPROVER",
        actorId: params.submitter.id,
        actorEmail: params.submitter.email,
      });
      return [];
    }

    const [meta, config] = await Promise.all([
      resolveQuestionContextMeta(params.question),
      EmailNotificationService.getRuntimeConfig(),
    ]);

    const tpl = ApprovalEmailTemplateService.renderSeniorLeaderPendingEmail({
      submissionId: params.submission.id,
      questionCode: params.question.code,
      questionContent: params.version.stem_html,
      departmentName: meta.departmentName,
      className: meta.className,
      subjectName: meta.subjectName,
      topicName: meta.topicName,
      submitterName: params.submitter.fullName,
      submittedAt: formatViTimestamp(params.submission.submitted_at),
      questionTypeLabel:
        QUESTION_TYPE_LABELS[params.question.question_type] ??
        params.question.question_type,
      appBaseUrl: config.appBaseUrl,
    });

    const records: ApprovalNotificationRecord[] = [];
    for (const recipient of recipients) {
      const { record } = await EmailNotificationService.sendIdempotent({
        approvalRequestId: params.submission.id,
        recipientUserId: recipient.userId,
        recipientEmail: recipient.email,
        notificationType: "APPROVAL_PENDING_SENIOR_LEADER",
        idempotencyKey: `pending:${params.submission.id}:${recipient.userId}`,
        subject: tpl.subject,
        html: tpl.html,
        text: tpl.text,
      });
      records.push(record);
    }

    // In-app notification strictly to the same authorized recipients
    await notificationsRepo.createMany(
      recipients.map((r) => ({
        user_id: r.userId,
        type: "SUBMISSION_PENDING",
        title: `Câu hỏi mới chờ duyệt (${params.question.code})`,
        message: `${params.submitter.fullName} vừa gửi câu hỏi ${params.question.code} trong phạm vi phụ trách của bạn.`,
        link_url: `/approvals?submissionId=${params.submission.id}`,
      }))
    );

    return records;
  } catch (err) {
    console.error("[ApprovalEmail] Failed dispatching Senior Leader emails:", err);
    return [];
  }
}

/**
 * Dispatches idempotent email notifications to eligible PRIEST_APPROVER users
 * when a Senior Leader escalates a question to the Priest (or Step 1 advances to Step 2).
 * Non-blocking: email failure NEVER rolls back the escalation or step transition.
 */
export async function dispatchPriestEscalationEmails(params: {
  submission: QuestionSubmissionRecord;
  question: QuestionRecord;
  version: QuestionVersionRecord;
  options: QuestionOptionRecord[];
  escalationId: string;
  escalationReason: string;
  escalator: { id: string; fullName: string; email: string };
  escalatedAt: string;
  step1HistorySummary: string;
  notificationType?: "APPROVAL_ESCALATED_TO_PRIEST" | "APPROVAL_STEP2_PRIEST";
}): Promise<ApprovalNotificationRecord[]> {
  try {
    const recipients = await resolveApprovalRecipients(
      params.question,
      "PRIEST_APPROVER",
      {
        excludeUserIds: [
          params.question.created_by,
          params.submission.submitted_by,
          params.escalator.id,
        ],
      }
    );

    if (recipients.length === 0) {
      await recordNoRecipientWarning({
        question: params.question,
        submissionId: params.submission.id,
        approvalLevel: "PRIEST_APPROVER",
        actorId: params.escalator.id,
        actorEmail: params.escalator.email,
      });
      return [];
    }

    const [meta, config, users] = await Promise.all([
      resolveQuestionContextMeta(params.question),
      EmailNotificationService.getRuntimeConfig(),
      usersRepo.list(),
    ]);

    const creator = users.find((u) => u.id === params.question.created_by);
    const parsedAnswer = safeJsonParse<{ text?: string }>(
      params.version.answer_key_json,
      {}
    );
    const correctOptionKeys = params.options
      .filter((o) => o.is_correct)
      .map((o) => `${o.option_key}. ${o.content_html}`)
      .join(" | ");
    const suggestedAnswer = parsedAnswer.text || correctOptionKeys || "";

    const tpl = ApprovalEmailTemplateService.renderPriestEscalationEmail({
      submissionId: params.submission.id,
      questionCode: params.question.code,
      questionContent: params.version.stem_html,
      options: params.options.map((o) => ({
        key: o.option_key,
        content: o.content_html,
        isCorrect: o.is_correct,
      })),
      suggestedAnswer,
      departmentName: meta.departmentName,
      className: meta.className,
      subjectName: meta.subjectName,
      topicName: meta.topicName,
      creatorName: creator?.full_name ?? params.question.created_by,
      escalatorName: params.escalator.fullName,
      escalatedAt: formatViTimestamp(params.escalatedAt),
      escalationReason: params.escalationReason,
      step1HistorySummary: params.step1HistorySummary,
      appBaseUrl: config.appBaseUrl,
    });

    const notifType = params.notificationType ?? "APPROVAL_ESCALATED_TO_PRIEST";
    const records: ApprovalNotificationRecord[] = [];
    for (const recipient of recipients) {
      const { record } = await EmailNotificationService.sendIdempotent({
        approvalRequestId: params.submission.id,
        recipientUserId: recipient.userId,
        recipientEmail: recipient.email,
        notificationType: notifType,
        idempotencyKey: `${notifType.toLowerCase()}:${params.escalationId}:${recipient.userId}`,
        subject: tpl.subject,
        html: tpl.html,
        text: tpl.text,
      });
      records.push(record);
    }

    await notificationsRepo.createMany(
      recipients.map((r) => ({
        user_id: r.userId,
        type: "APPROVAL_ESCALATED",
        title: `Yêu cầu phê duyệt cấp cao (${params.question.code})`,
        message: `${params.escalator.fullName} chuyển lên Cha câu hỏi ${params.question.code}. Lý do: ${params.escalationReason}`,
        link_url: `/approvals/escalated?submissionId=${params.submission.id}`,
      }))
    );

    return records;
  } catch (err) {
    console.error("[ApprovalEmail] Failed dispatching Priest emails:", err);
    return [];
  }
}

/**
 * Escalates a PENDING Step-1 submission from a Senior Leader (or Edu Admin / Super Admin)
 * to PRIEST_APPROVER.
 * - Strictly validates RBAC, Scope, status, non-self-approval, and mandatory reason.
 * - NEVER approves the question.
 * - NEVER modifies previous approval history.
 */
export async function escalateSubmissionToPriest(
  actor: ActorContext | null,
  submissionId: string,
  rawInput: unknown
): Promise<{
  escalation: ApprovalEscalationRecord;
  notifications: ApprovalNotificationRecord[];
}> {
  const active = assertPermission(actor, "approvals", "APPROVE");
  const input = escalateSubmissionSchema.parse(rawInput);

  const submission = await approvalsRepo.findSubmissionById(submissionId);
  if (!submission) {
    throw new AuthorizationError(
      "Không tìm thấy hồ sơ trình duyệt.",
      404,
      "NOT_FOUND"
    );
  }
  if (submission.status !== "PENDING") {
    throw new AuthorizationError(
      "Chỉ có thể chuyển lên Cha khi yêu cầu đang ở trạng thái chờ phê duyệt (PENDING).",
      400,
      "INVALID_SUBMISSION_STATUS"
    );
  }
  if (submission.current_step !== 1) {
    throw new AuthorizationError(
      "Yêu cầu này đã ở cấp phê duyệt của Cha rồi.",
      400,
      "ALREADY_AT_PRIEST_LEVEL"
    );
  }

  const existingOpen =
    await approvalEscalationsRepo.findOpenBySubmission(submission.id);
  if (existingOpen) {
    throw new AuthorizationError(
      "Yêu cầu này đã được chuyển lên Cha trước đó và đang chờ xử lý.",
      400,
      "ALREADY_ESCALATED"
    );
  }

  const [question, version] = await Promise.all([
    questionsRepo.findQuestionById(submission.question_id),
    questionsRepo.findVersionById(submission.question_version_id),
  ]);
  if (!question || !version) {
    throw new AuthorizationError("Dữ liệu câu hỏi không tồn tại.", 404);
  }
  if (version.version_status === "APPROVED") {
    throw new AuthorizationError(
      "Câu hỏi đã được phê duyệt chính thức, không thể chuyển cấp.",
      400,
      "ALREADY_APPROVED"
    );
  }

  // INV-03: Cannot escalate own question
  assertNotSelfApproval(active, question.created_by, submission.submitted_by);

  // Verify Step-1 approver role & scope
  const isSuperAdmin = active.roles.includes("SUPER_ADMIN");
  const isStep1Approver =
    isSuperAdmin ||
    active.roles.includes("SENIOR_LEADER_APPROVER") ||
    active.roles.includes("EDUCATION_ADMIN");

  if (!isStep1Approver) {
    throw new AuthorizationError(
      "Chỉ Huynh trưởng cấp cao hoặc Quản trị giáo dục có quyền duyệt Bước 1 mới được chuyển lên Cha.",
      403,
      "ESCALATION_ROLE_FORBIDDEN"
    );
  }

  const [cls, policies, options, priorApprovals, users] = await Promise.all([
    classesRepo.findById(question.class_id),
    approvalsRepo.listPolicies(),
    questionsRepo.listOptionsByVersion(version.id),
    approvalsRepo.listApprovalsByQuestion(question.id),
    usersRepo.list(),
  ]);

  if (!isSuperAdmin) {
    const inScope =
      canAccessScope(active, {
        classId: question.class_id,
        subjectId: question.subject_id,
        contentGroup: question.content_group,
        requireApproveFlag: true,
      }) ||
      (cls?.parent_id
        ? canAccessScope(active, {
            classId: cls.parent_id,
            requireApproveFlag: true,
          })
        : false);

    if (!inScope) {
      throw new AuthorizationError(
        "Bạn không có quyền chuyển cấp câu hỏi nằm ngoài phạm vi lớp/môn phụ trách.",
        403,
        "OUT_OF_SCOPE"
      );
    }
  }

  const policy: ApprovalPolicyRecord | null =
    policies.find((p) => p.id === submission.policy_id) ?? null;

  // 1. Create immutable escalation record
  const escalation = await approvalEscalationsRepo.create({
    question_id: question.id,
    submission_id: submission.id,
    from_approver_id: active.user.id,
    to_approval_level: "PRIEST_APPROVER",
    reason: input.reason,
  });

  // 2. Move submission workflow to Step 2 (PRIEST_APPROVER) WITHOUT approving the question
  await approvalsRepo.updateSubmission(submission.id, {
    current_step: 2,
    status: "PENDING",
  });

  // 3. Audit Log
  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "QUESTION_ESCALATE_TO_PRIEST",
    entityType: "Question",
    entityId: question.id,
    changes: {
      escalationId: escalation.id,
      submissionId: submission.id,
      policyName: policy?.name ?? "Mặc định",
      reason: input.reason,
    },
  });

  // 4. Build Step-1 history summary & dispatch Priest emails (non-blocking)
  const userMap = new Map(users.map((u) => [u.id, u.full_name]));
  const subApprovals = priorApprovals.filter(
    (a) => a.submission_id === submission.id
  );
  const step1HistorySummary =
    subApprovals.length > 0
      ? subApprovals
          .map(
            (a) =>
              `Bước ${a.step_number} (${userMap.get(a.reviewer_id) ?? a.reviewer_id}): ${a.reason || a.action}`
          )
          .join("; ")
      : `Chưa phê duyệt ở Bước 1 — ${active.user.full_name} chuyển trực tiếp lên Cha thẩm định.`;

  const notifications = await dispatchPriestEscalationEmails({
    submission: { ...submission, current_step: 2 },
    question,
    version,
    options,
    escalationId: escalation.id,
    escalationReason: input.reason,
    escalator: {
      id: active.user.id,
      fullName: active.user.full_name,
      email: active.user.email,
    },
    escalatedAt: escalation.created_at,
    step1HistorySummary,
    notificationType: "APPROVAL_ESCALATED_TO_PRIEST",
  });

  return { escalation, notifications };
}

/**
 * Lists all escalated approval requests for the Priest High-Level Approval Page.
 * Strictly restricted to PRIEST_APPROVER and SUPER_ADMIN.
 */
export async function listEscalatedApprovalsForPriest(
  actor: ActorContext | null,
  filters?: {
    departmentId?: string;
    classId?: string;
    topicId?: string;
    escalatorId?: string;
    dateFrom?: string;
    dateTo?: string;
    status?: "OPEN" | "RESOLVED" | "ALL";
  }
): Promise<EscalatedApprovalItem[]> {
  const active = assertPermission(actor, "approvals", "VIEW");
  const isPriestOrAdmin =
    active.roles.includes("PRIEST_APPROVER") ||
    active.roles.includes("SUPER_ADMIN");

  if (!isPriestOrAdmin) {
    throw new AuthorizationError(
      "Chỉ Cha phê duyệt cấp cao (hoặc Quản trị tối cao) mới được truy cập trang phê duyệt chuyển cấp.",
      403,
      "PRIEST_ROLE_REQUIRED"
    );
  }

  const [
    escalations,
    bank,
    classes,
    subjects,
    topics,
    users,
    allNotifications,
  ] = await Promise.all([
    approvalEscalationsRepo.list(),
    questionsRepo.loadBankSnapshot(),
    classesRepo.list(),
    subjectsRepo.list(),
    curriculumRepo.listTopics(),
    usersRepo.list(),
    approvalNotificationsRepo.listRecent(300),
  ]);

  const submissionMap = new Map(bank.submissions.map((s) => [s.id, s]));
  const questionMap = new Map(bank.questions.map((q) => [q.id, q]));
  const versionMap = new Map(bank.versions.map((v) => [v.id, v]));
  const classMap = new Map(classes.map((c) => [c.id, c]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const topicMap = new Map(topics.map((t) => [t.id, t]));
  const userMap = new Map(users.map((u) => [u.id, u]));

  const items: EscalatedApprovalItem[] = [];

  for (const esc of escalations) {
    if (
      filters?.status &&
      filters.status !== "ALL" &&
      esc.status !== filters.status
    ) {
      continue;
    }
    if (filters?.escalatorId && esc.from_approver_id !== filters.escalatorId) {
      continue;
    }
    if (filters?.dateFrom && esc.created_at.slice(0, 10) < filters.dateFrom) {
      continue;
    }
    if (filters?.dateTo && esc.created_at.slice(0, 10) > filters.dateTo) {
      continue;
    }

    const sub = submissionMap.get(esc.submission_id);
    const q = questionMap.get(esc.question_id);
    if (!sub || !q) continue;
    const v = versionMap.get(sub.question_version_id);
    if (!v) continue;

    const cls = classMap.get(q.class_id);
    const dept = cls?.parent_id
      ? classMap.get(cls.parent_id)
      : cls?.node_type === "SECTOR"
        ? cls
        : undefined;

    if (filters?.classId && q.class_id !== filters.classId) continue;
    if (
      filters?.departmentId &&
      dept?.id !== filters.departmentId &&
      q.class_id !== filters.departmentId
    ) {
      continue;
    }
    if (filters?.topicId && q.topic_id !== filters.topicId) continue;

    // Respect Priest's explicit scope if configured
    if (!active.roles.includes("SUPER_ADMIN") && active.scopes.length > 0) {
      const inScope =
        canAccessScope(active, {
          classId: q.class_id,
          subjectId: q.subject_id,
          contentGroup: q.content_group,
          requireApproveFlag: true,
        }) ||
        (cls?.parent_id
          ? canAccessScope(active, {
              classId: cls.parent_id,
              requireApproveFlag: true,
            })
          : false);
      if (!inScope) continue;
    }

    const options = bank.options
      .filter((o) => o.question_version_id === v.id)
      .sort((a, b) => a.sort_order - b.sort_order);

    const step1History = bank.approvals
      .filter((a) => a.submission_id === sub.id)
      .map((a) => ({
        ...a,
        reviewer_name: userMap.get(a.reviewer_id)?.full_name ?? a.reviewer_id,
      }));

    const notifications = allNotifications.filter(
      (n) => n.approval_request_id === sub.id
    );

    const isSelf =
      active.user.id === q.created_by || active.user.id === sub.submitted_by;
    const canReview =
      !isSelf &&
      sub.status === "PENDING" &&
      esc.status === "OPEN" &&
      active.permissions.has("approvals:approve");

    items.push({
      escalation: esc,
      submission: sub,
      question: q,
      version: v,
      options,
      step1History,
      notifications,
      department_id: dept?.id ?? "",
      department_name: dept?.name ?? "Chưa phân ngành",
      class_name: cls?.name ?? q.class_id,
      subject_name: subjectMap.get(q.subject_id)?.name ?? q.subject_id,
      topic_name: q.topic_id ? (topicMap.get(q.topic_id)?.name ?? "") : "",
      creator_name: userMap.get(q.created_by)?.full_name ?? q.created_by,
      escalator_name:
        userMap.get(esc.from_approver_id)?.full_name ?? esc.from_approver_id,
      can_actor_review: canReview,
      cannot_review_reason: isSelf
        ? "Không thể tự phê duyệt câu hỏi do chính mình tạo/gửi."
        : sub.status !== "PENDING"
          ? "Yêu cầu này đã được xử lý."
          : undefined,
    });
  }

  return items;
}

/**
 * Re-renders email content for safely retrying a FAILED ApprovalNotification record.
 */
export async function retryFailedApprovalNotification(
  actor: ActorContext | null,
  notificationId: string
): Promise<ApprovalNotificationRecord> {
  const active = assertPermission(actor, "settings", "MANAGE");
  const existing = await approvalNotificationsRepo.findById(notificationId);
  if (!existing) {
    throw new AuthorizationError(
      "Không tìm thấy bản ghi email cần gửi lại.",
      404,
      "NOT_FOUND"
    );
  }
  if (!existing.recipient_email) {
    throw new AuthorizationError(
      "Bản ghi cảnh báo này không có địa chỉ email người nhận để gửi lại.",
      400,
      "NO_RECIPIENT_EMAIL"
    );
  }

  const config = await EmailNotificationService.getRuntimeConfig();
  const submission = await approvalsRepo.findSubmissionById(
    existing.approval_request_id
  );

  let rendered: { subject: string; html: string; text: string };
  if (submission) {
    const [question, version] = await Promise.all([
      questionsRepo.findQuestionById(submission.question_id),
      questionsRepo.findVersionById(submission.question_version_id),
    ]);
    if (question && version) {
      const [meta, users] = await Promise.all([
        resolveQuestionContextMeta(question),
        usersRepo.list(),
      ]);
      const userMap = new Map(users.map((u) => [u.id, u.full_name]));

      if (existing.notification_type === "TEACHER_APPROVAL_RESULT") {
        const submitterName =
          userMap.get(submission.submitted_by) ?? "Giáo lý viên";
        const rebuilt = await buildTeacherApprovalResultEmail({
          submissionId: submission.id,
          submitterName,
        });
        rendered =
          rebuilt ??
          ApprovalEmailTemplateService.renderConnectionTestEmail(
            existing.recipient_email
          );
      } else if (
        existing.notification_type === "APPROVAL_ESCALATED_TO_PRIEST" ||
        existing.notification_type === "APPROVAL_STEP2_PRIEST"
      ) {
        const [options, escalations] = await Promise.all([
          questionsRepo.listOptionsByVersion(version.id),
          approvalEscalationsRepo.listBySubmission(submission.id),
        ]);
        const latestEsc = escalations[0];
        const parsedAnswer = safeJsonParse<{ text?: string }>(
          version.answer_key_json,
          {}
        );
        rendered = ApprovalEmailTemplateService.renderPriestEscalationEmail({
          submissionId: submission.id,
          questionCode: question.code,
          questionContent: version.stem_html,
          options: options.map((o) => ({
            key: o.option_key,
            content: o.content_html,
            isCorrect: o.is_correct,
          })),
          suggestedAnswer: parsedAnswer.text || "",
          departmentName: meta.departmentName,
          className: meta.className,
          subjectName: meta.subjectName,
          topicName: meta.topicName,
          creatorName: userMap.get(question.created_by) ?? question.created_by,
          escalatorName: latestEsc
            ? (userMap.get(latestEsc.from_approver_id) ??
              latestEsc.from_approver_id)
            : "Huynh trưởng cấp cao",
          escalatedAt: formatViTimestamp(
            latestEsc?.created_at ?? existing.created_at
          ),
          escalationReason:
            latestEsc?.reason ?? "Yêu cầu Cha phê duyệt cấp cao.",
          step1HistorySummary: "Gửi lại thông báo phê duyệt cấp cao.",
          appBaseUrl: config.appBaseUrl,
        });
      } else {
        rendered = ApprovalEmailTemplateService.renderSeniorLeaderPendingEmail({
          submissionId: submission.id,
          questionCode: question.code,
          questionContent: version.stem_html,
          departmentName: meta.departmentName,
          className: meta.className,
          subjectName: meta.subjectName,
          topicName: meta.topicName,
          submitterName:
            userMap.get(submission.submitted_by) ?? submission.submitted_by,
          submittedAt: formatViTimestamp(submission.submitted_at),
          questionTypeLabel:
            QUESTION_TYPE_LABELS[question.question_type] ??
            question.question_type,
          appBaseUrl: config.appBaseUrl,
        });
      }
    } else {
      rendered = ApprovalEmailTemplateService.renderConnectionTestEmail(
        existing.recipient_email
      );
    }
  } else {
    rendered = ApprovalEmailTemplateService.renderConnectionTestEmail(
      existing.recipient_email
    );
  }

  const retried = await EmailNotificationService.retryNotification(
    existing.id,
    rendered
  );

  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "EMAIL_NOTIFICATION_RETRY",
    entityType: "ApprovalNotification",
    entityId: retried.id,
    changes: {
      recipientEmail: retried.recipient_email,
      status: retried.status,
      attemptCount: retried.attempt_count,
    },
  });

  return retried;
}

export async function getNotificationsForSubmission(
  actor: ActorContext | null,
  submissionId: string
): Promise<{
  notifications: ApprovalNotificationRecord[];
  escalations: ApprovalEscalationRecord[];
}> {
  assertPermission(actor, "approvals", "VIEW");
  const [notifications, escalations] = await Promise.all([
    approvalNotificationsRepo.listByApprovalRequest(submissionId),
    approvalEscalationsRepo.listBySubmission(submissionId),
  ]);
  return { notifications, escalations };
}

export function isEligibleStep1Role(
  actor: ActorContext,
  policy: ApprovalPolicyRecord | null
): boolean {
  if (actor.roles.includes("SUPER_ADMIN")) return true;
  const step1Roles = safeJsonParse<RoleCode[]>(policy?.step1_role_codes_json, [
    "SENIOR_LEADER_APPROVER",
    "EDUCATION_ADMIN",
    "SUPER_ADMIN",
  ]);
  return actor.roles.some((r) => step1Roles.includes(r));
}

