import { logAudit } from "@/lib/audit/logger";
import { classesRepo, subjectsRepo, usersRepo } from "@/lib/db/repositories";
import { approvalsRepo, questionsRepo } from "@/lib/db/question-repositories";
import type {
  QuestionApprovalRecord,
  QuestionSubmissionRecord,
} from "@/types/domain";
import type { ApprovalNotificationRecord } from "../domain/types";
import { approvalNotificationsRepo } from "../infrastructure/notification-repositories";
import { ApprovalEmailTemplateService } from "./approval-email-template-service";
import { EmailNotificationService } from "./email-notification-service";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ResolvedSubmitter {
  submission: QuestionSubmissionRecord;
  userId: string;
  fullName: string;
  email: string | null;
  invalidReason?: string;
}

function formatViTime(iso: string): string {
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
 * Resolves the exact submitter strictly from the original QuestionSubmission record.
 * - Uses submitted_by -> Users (never uses reviewer's email, never hardcodes,
 *   never falls back to question.created_by when submitted_by is present).
 * - Validates email format cleanly.
 */
export async function resolveQuestionSubmitter(
  questionSubmissionId: string
): Promise<ResolvedSubmitter | null> {
  const submission = await approvalsRepo.findSubmissionById(questionSubmissionId);
  if (!submission) return null;

  const submitterId = submission.submitted_by;
  if (!submitterId) {
    return {
      submission,
      userId: "",
      fullName: "Giáo lý viên",
      email: null,
      invalidReason: "Bản ghi gửi duyệt không có thông tin người gửi.",
    };
  }

  const user = await usersRepo.findById(submitterId);
  if (!user) {
    return {
      submission,
      userId: submitterId,
      fullName: submitterId,
      email: null,
      invalidReason: "Không tìm thấy tài khoản người gửi câu hỏi trong hệ thống.",
    };
  }

  const email = (user.email || "").trim().toLowerCase();
  if (!EMAIL_REGEX.test(email)) {
    return {
      submission,
      userId: user.id,
      fullName: user.full_name,
      email: null,
      invalidReason: `Tài khoản người gửi (${user.full_name}) không có địa chỉ email hợp lệ.`,
    };
  }

  return {
    submission,
    userId: user.id,
    fullName: user.full_name,
    email,
  };
}

/**
 * Builds the aggregated Teacher Approval Result email payload for a submission or batch.
 * - Deduplicates strictly by question_id (keeping the latest submission per question
 *   so old & new versions are never double-counted).
 * - Uses actual official reasons recorded in QuestionApprovals (never AI-generated).
 */
export async function buildTeacherApprovalResultEmail(params: {
  submissionId: string;
  submitterName: string;
  processedAt?: string;
}) {
  const [bank, classes, subjects, users, config] = await Promise.all([
    questionsRepo.loadBankSnapshot(),
    classesRepo.list(),
    subjectsRepo.list(),
    usersRepo.list(),
    EmailNotificationService.getRuntimeConfig(),
  ]);

  const targetSub = bank.submissions.find((s) => s.id === params.submissionId);
  if (!targetSub) return null;

  // Scope: same batch_import_id + same submitter if batch exists, else single submission
  const rawScopeSubs = targetSub.batch_import_id
    ? bank.submissions.filter(
        (s) =>
          s.batch_import_id === targetSub.batch_import_id &&
          s.submitted_by === targetSub.submitted_by
      )
    : [targetSub];

  // Deduplicate by question_id (keep the latest submission per question_id)
  const latestByQuestionId = new Map<string, QuestionSubmissionRecord>();
  for (const sub of rawScopeSubs) {
    const prev = latestByQuestionId.get(sub.question_id);
    if (!prev || sub.updated_at.localeCompare(prev.updated_at) >= 0) {
      latestByQuestionId.set(sub.question_id, sub);
    }
  }
  const scopeSubs = Array.from(latestByQuestionId.values());

  const questionMap = new Map(bank.questions.map((q) => [q.id, q]));
  const versionMap = new Map(bank.versions.map((v) => [v.id, v]));
  const classMap = new Map(classes.map((c) => [c.id, c]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const userMap = new Map(users.map((u) => [u.id, u.full_name]));

  // Map latest approval decision record per submission_id
  const latestApprovalBySub = new Map<string, QuestionApprovalRecord>();
  for (const app of bank.approvals) {
    const prev = latestApprovalBySub.get(app.submission_id);
    if (!prev || app.created_at.localeCompare(prev.created_at) >= 0) {
      latestApprovalBySub.set(app.submission_id, app);
    }
  }

  let approvedCount = 0;
  let rejectedCount = 0;
  let revisionCount = 0;
  let pendingCount = 0;

  const byClassMap = new Map<
    string,
    {
      departmentName: string;
      className: string;
      subjectName: string;
      approved: number;
      rejected: number;
      revisionRequired: number;
    }
  >();

  const approvedItems: Array<{
    code: string;
    preview: string;
    scopeLabel: string;
    versionNumber: number;
  }> = [];
  const rejectedItems: Array<{
    code: string;
    content: string;
    scopeLabel: string;
    reason: string;
    reviewerName: string;
    processedAt: string;
  }> = [];
  const revisionItems: Array<{
    code: string;
    content: string;
    scopeLabel: string;
    reason: string;
    guidance: string;
  }> = [];

  for (const sub of scopeSubs) {
    const q = questionMap.get(sub.question_id);
    const v = versionMap.get(sub.question_version_id);
    if (!q || !v) continue;

    const cls = classMap.get(q.class_id);
    const dept = cls?.parent_id
      ? classMap.get(cls.parent_id)
      : cls?.node_type === "SECTOR"
        ? cls
        : undefined;
    const deptName = dept?.name ?? "Chưa phân ngành";
    const clsName = cls?.name ?? q.class_id;
    const subName = subjectMap.get(q.subject_id)?.name ?? q.subject_id;
    const scopeLabel = `${deptName} / ${clsName} / ${subName}`;

    const groupKey = `${deptName}__${clsName}__${subName}`;
    const group = byClassMap.get(groupKey) ?? {
      departmentName: deptName,
      className: clsName,
      subjectName: subName,
      approved: 0,
      rejected: 0,
      revisionRequired: 0,
    };

    const appRec = latestApprovalBySub.get(sub.id);
    const reviewerName = appRec
      ? (userMap.get(appRec.reviewer_id) ?? appRec.reviewer_id)
      : "Người phê duyệt";

    if (sub.status === "APPROVED") {
      approvedCount += 1;
      group.approved += 1;
      approvedItems.push({
        code: q.code,
        preview: v.stem_html,
        scopeLabel,
        versionNumber: v.version_number,
      });
    } else if (sub.status === "REJECTED") {
      rejectedCount += 1;
      group.rejected += 1;
      rejectedItems.push({
        code: q.code,
        content: v.stem_html,
        scopeLabel,
        reason: appRec?.reason || "Không đạt yêu cầu phê duyệt.",
        reviewerName,
        processedAt: formatViTime(appRec?.created_at ?? sub.updated_at),
      });
    } else if (sub.status === "REVISION_REQUIRED") {
      revisionCount += 1;
      group.revisionRequired += 1;
      revisionItems.push({
        code: q.code,
        content: v.stem_html,
        scopeLabel,
        reason: appRec?.reason || "Cần chỉnh sửa lại nội dung câu hỏi.",
        guidance:
          "Vui lòng đăng nhập vào mục \"Câu hỏi của tôi\", mở câu hỏi này để chỉnh sửa theo góp ý và gửi phê duyệt lại.",
      });
    } else {
      pendingCount += 1;
    }

    byClassMap.set(groupKey, group);
  }

  const batchCode = targetSub.batch_import_id || targetSub.id;
  const processedAtIso = params.processedAt || targetSub.updated_at;

  return ApprovalEmailTemplateService.renderTeacherApprovalResultEmail({
    submitterName: params.submitterName,
    batchCode,
    submittedAt: formatViTime(targetSub.submitted_at),
    processedAt: formatViTime(processedAtIso),
    totals: {
      processed: approvedCount + rejectedCount + revisionCount,
      approved: approvedCount,
      rejected: rejectedCount,
      revisionRequired: revisionCount,
      pending: pendingCount,
    },
    byClass: Array.from(byClassMap.values()),
    approvedItems,
    rejectedItems,
    revisionItems,
    appBaseUrl: config.appBaseUrl,
  });
}

/**
 * Independent, non-blocking side effect triggered ONLY AFTER a final approval result
 * (APPROVED, REJECTED, or REVISION_REQUIRED) is persisted.
 * - Never sends for PENDING or Escalation.
 * - Never rolls back approval decisions on error.
 */
export async function dispatchTeacherApprovalResultEmail(params: {
  approvalEvent: QuestionApprovalRecord;
  submissionId: string;
  questionId: string;
  reviewerId: string;
  reviewerEmail: string;
}): Promise<ApprovalNotificationRecord | null> {
  try {
    const resolved = await resolveQuestionSubmitter(params.submissionId);
    if (!resolved) return null;

    // Never send result email to the reviewer instead of the submitter
    const idempotencyKey = `teacher_result:${params.approvalEvent.id}:${params.questionId}:${resolved.userId || "unknown"}:TEACHER_APPROVAL_RESULT`;

    if (!resolved.email) {
      const existing =
        await approvalNotificationsRepo.findByIdempotencyKey(idempotencyKey);
      if (existing) return existing;

      const failed = await approvalNotificationsRepo.create({
        approval_request_id: params.submissionId,
        recipient_user_id: resolved.userId,
        recipient_email: "",
        notification_type: "TEACHER_APPROVAL_RESULT",
        status: "FAILED",
        attempt_count: 0,
        last_error:
          resolved.invalidReason ||
          "Không tìm thấy địa chỉ email hợp lệ của Giáo lý viên gửi câu hỏi.",
        idempotency_key: idempotencyKey,
      });

      await logAudit({
        userId: params.reviewerId,
        userEmail: params.reviewerEmail,
        action: "APPROVAL_NO_RECIPIENT_WARNING",
        entityType: "ApprovalNotification",
        entityId: failed.id,
        changes: {
          submissionId: params.submissionId,
          warning: failed.last_error,
        },
      });
      return failed;
    }

    const rendered = await buildTeacherApprovalResultEmail({
      submissionId: params.submissionId,
      submitterName: resolved.fullName,
      processedAt: params.approvalEvent.created_at,
    });
    if (!rendered) return null;

    const { record } = await EmailNotificationService.sendIdempotent({
      approvalRequestId: params.submissionId,
      recipientUserId: resolved.userId,
      recipientEmail: resolved.email,
      notificationType: "TEACHER_APPROVAL_RESULT",
      idempotencyKey,
      subject: rendered.subject,
      html: rendered.html,
      text: rendered.text,
    });
    return record;
  } catch (err) {
    console.error("[TeacherResultEmail] Failed dispatching result email:", err);
    return null;
  }
}

