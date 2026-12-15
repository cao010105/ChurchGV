import { logAudit } from "@/lib/audit/logger";
import { classesRepo, rbacRepo, subjectsRepo, usersRepo } from "@/lib/db/repositories";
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
import { nowIso, safeJsonParse } from "@/lib/utils";
import { reviewSubmissionSchema } from "@/lib/validators/phase2";
import type {
  ActorContext,
  ApprovalPolicyRecord,
  QuestionOptionRecord,
  QuestionRecord,
  QuestionSubmissionRecord,
  QuestionVersionRecord,
  RoleCode,
} from "@/types/domain";

export interface ApprovalQueueItem {
  submission: QuestionSubmissionRecord;
  question: QuestionRecord;
  version: QuestionVersionRecord;
  options: QuestionOptionRecord[];
  policy: ApprovalPolicyRecord | null;
  class_name: string;
  subject_name: string;
  submitter_name: string;
  can_actor_review: boolean;
  cannot_review_reason?: string;
}

async function resolvePolicyForQuestion(
  question: QuestionRecord
): Promise<ApprovalPolicyRecord | null> {
  const policies = await approvalsRepo.listPolicies();
  // Prefer specific policy matching content_group
  const exact = policies.find((p) => p.content_group === question.content_group);
  return exact ?? policies.find((p) => p.content_group === "GENERAL") ?? null;
}

async function notifyRoleUsers(
  roleCodes: RoleCode[],
  payload: { type: string; title: string; message: string; link_url: string }
) {
  const rbac = await rbacRepo.loadRbacSnapshot();
  const targetRoleIds = new Set(
    rbac.roles.filter((r) => roleCodes.includes(r.code)).map((r) => r.id)
  );
  const userIds = Array.from(
    new Set(
      rbac.userRoles
        .filter((ur) => targetRoleIds.has(ur.role_id))
        .map((ur) => ur.user_id)
    )
  );
  await notificationsRepo.createMany(
    userIds.map((uid) => ({ user_id: uid, ...payload }))
  );
}

/**
 * QL-01 Step 2-4: Submits a question's current version for approval.
 * Preserves any existing approved_version_id on the question until the new version is approved.
 */
export async function submitQuestionForApproval(
  actor: ActorContext | null,
  questionId: string,
  options?: { batchImportId?: string }
): Promise<QuestionSubmissionRecord> {
  const active = assertPermission(actor, "questions", "SUBMIT");
  const question = await questionsRepo.findQuestionById(questionId);
  if (!question) {
    throw new AuthorizationError("Không tìm thấy câu hỏi.", 404, "NOT_FOUND");
  }

  const version = await questionsRepo.findVersionById(question.current_version_id);
  if (!version) {
    throw new AuthorizationError("Không tìm thấy phiên bản câu hỏi.", 400);
  }
  if (version.version_status === "PENDING") {
    throw new AuthorizationError("Phiên bản này đang trong hàng chờ phê duyệt.", 400);
  }
  if (version.version_status === "APPROVED") {
    throw new AuthorizationError("Phiên bản này đã được phê duyệt.", 400);
  }

  const policy = await resolvePolicyForQuestion(question);
  const requiredSteps = policy?.requires_priest_step2 ? 2 : 1;
  const ts = nowIso();

  await questionsRepo.updateVersionStatus(version.id, "PENDING");

  // Only change question.status to PENDING if it does NOT already have an approved_version_id.
  // If it already has an approved_version_id, keep the official bank question intact until re-approved!
  if (!question.approved_version_id) {
    await questionsRepo.updateQuestion(question.id, {
      status: "PENDING",
      updated_by: active.user.id,
    });
  }

  const submission = await approvalsRepo.insertSubmission({
    question_id: question.id,
    question_version_id: version.id,
    policy_id: policy?.id ?? "",
    submitted_by: active.user.id,
    submitted_at: ts,
    current_step: 1,
    required_steps: requiredSteps,
    status: "PENDING",
    batch_import_id: options?.batchImportId ?? "",
    updated_at: ts,
  });

  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action: "QUESTION_SUBMIT",
    entityType: "Question",
    entityId: question.id,
    changes: {
      submissionId: submission.id,
      versionId: version.id,
      requiredSteps,
      policyName: policy?.name ?? "Default",
    },
  });

  const step1Roles = safeJsonParse<RoleCode[]>(
    policy?.step1_role_codes_json,
    ["SENIOR_LEADER_APPROVER", "EDUCATION_ADMIN", "PRIEST_APPROVER"]
  );
  await notifyRoleUsers(step1Roles, {
    type: "SUBMISSION_PENDING",
    title: `Câu hỏi mới chờ duyệt (${question.code})`,
    message: `${active.user.full_name} vừa gửi câu hỏi ${question.code} chờ phê duyệt QL-01.`,
    link_url: "/approvals",
  });

  return submission;
}

function evaluateReviewerEligibility(
  actor: ActorContext,
  submission: QuestionSubmissionRecord,
  question: QuestionRecord,
  policy: ApprovalPolicyRecord | null,
  parentSectorId?: string
): { allowed: boolean; reason?: string } {
  if (
    actor.user.id === question.created_by ||
    actor.user.id === submission.submitted_by
  ) {
    return {
      allowed: false,
      reason: "Không thể tự phê duyệt câu hỏi do chính mình tạo/gửi (QL-01).",
    };
  }

  const isPriest = actor.roles.includes("PRIEST_APPROVER");
  const isSuperAdmin = actor.roles.includes("SUPER_ADMIN");

  // Step 2 requires PRIEST_APPROVER (or SUPER_ADMIN)
  if (submission.current_step === 2 && policy?.requires_priest_step2) {
    if (!isPriest && !isSuperAdmin) {
      return {
        allowed: false,
        reason:
          "Câu hỏi Giáo lý/Kinh Thánh/Thần học đang chờ bước phê duyệt bổ sung từ Cha.",
      };
    }
    return { allowed: true };
  }

  // Step 1 role check
  const step1Roles = safeJsonParse<RoleCode[]>(policy?.step1_role_codes_json, [
    "SENIOR_LEADER_APPROVER",
    "EDUCATION_ADMIN",
    "PRIEST_APPROVER",
    "SUPER_ADMIN",
  ]);
  const roleAllowed =
    isSuperAdmin ||
    (isPriest && Boolean(policy?.allow_priest_direct_approve ?? true)) ||
    actor.roles.some((r) => step1Roles.includes(r));

  if (!roleAllowed) {
    return {
      allowed: false,
      reason: "Vai trò của bạn không nằm trong danh sách người duyệt bước này.",
    };
  }

  // Scope check for non-SuperAdmin & non-Priest
  if (!isSuperAdmin && !isPriest) {
    const inScope =
      canAccessScope(actor, {
        classId: question.class_id,
        subjectId: question.subject_id,
        contentGroup: question.content_group,
        requireApproveFlag: true,
      }) ||
      (parentSectorId
        ? canAccessScope(actor, {
            classId: parentSectorId,
            requireApproveFlag: true,
          })
        : false);
    if (!inScope) {
      return {
        allowed: false,
        reason: "Câu hỏi nằm ngoài phạm vi lớp/môn bạn được phân công phê duyệt.",
      };
    }
  }

  return { allowed: true };
}

export async function getApprovalCenterData(actor: ActorContext | null) {
  const active = assertPermission(actor, "approvals", "VIEW");

  const [bank, policies, classes, subjects, users] = await Promise.all([
    questionsRepo.loadBankSnapshot(),
    approvalsRepo.listPolicies(),
    classesRepo.list(),
    subjectsRepo.list(),
    usersRepo.list(),
  ]);

  const questionMap = new Map(bank.questions.map((q) => [q.id, q]));
  const versionMap = new Map(bank.versions.map((v) => [v.id, v]));
  const policyMap = new Map(policies.map((p) => [p.id, p]));
  const classMap = new Map(classes.map((c) => [c.id, c]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const userMap = new Map(users.map((u) => [u.id, u]));

  const stats = {
    pending: bank.submissions.filter((s) => s.status === "PENDING").length,
    pendingPriestStep2: bank.submissions.filter(
      (s) => s.status === "PENDING" && s.current_step === 2
    ).length,
    approved: bank.questions.filter((q) => q.status === "APPROVED").length,
    rejected: bank.questions.filter((q) => q.status === "REJECTED").length,
    revisionRequired: bank.questions.filter(
      (q) => q.status === "REVISION_REQUIRED"
    ).length,
  };

  const pendingSubmissions = bank.submissions
    .filter((s) => s.status === "PENDING")
    .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at));

  const queue: ApprovalQueueItem[] = [];
  for (const sub of pendingSubmissions) {
    const q = questionMap.get(sub.question_id);
    const v = versionMap.get(sub.question_version_id);
    if (!q || !v) continue;
    const pol = policyMap.get(sub.policy_id) ?? null;
    const cls = classMap.get(q.class_id);
    const eligibility = evaluateReviewerEligibility(
      active,
      sub,
      q,
      pol,
      cls?.parent_id
    );
    const options = bank.options
      .filter((o) => o.question_version_id === v.id)
      .sort((a, b) => a.sort_order - b.sort_order);

    queue.push({
      submission: sub,
      question: q,
      version: v,
      options,
      policy: pol,
      class_name: cls?.name ?? q.class_id,
      subject_name: subjectMap.get(q.subject_id)?.name ?? q.subject_id,
      submitter_name: userMap.get(sub.submitted_by)?.full_name ?? sub.submitted_by,
      can_actor_review: eligibility.allowed,
      cannot_review_reason: eligibility.reason,
    });
  }

  return { stats, queue };
}

/**
 * QL-01 Step 6-8: Executes APPROVE, REJECT, or REQUEST_REVISION on a pending submission.
 */
export async function reviewSubmission(
  actor: ActorContext | null,
  submissionId: string,
  rawInput: unknown
) {
  const input = reviewSubmissionSchema.parse(rawInput);
  const requiredAction = input.action === "APPROVE" ? "APPROVE" : "REJECT";
  const active = assertPermission(actor, "approvals", requiredAction);

  const submission = await approvalsRepo.findSubmissionById(submissionId);
  if (!submission) {
    throw new AuthorizationError("Không tìm thấy hồ sơ trình duyệt.", 404, "NOT_FOUND");
  }
  if (submission.status !== "PENDING") {
    throw new AuthorizationError("Hồ sơ trình duyệt này đã được xử lý.", 400);
  }

  const question = await questionsRepo.findQuestionById(submission.question_id);
  const version = await questionsRepo.findVersionById(submission.question_version_id);
  if (!question || !version) {
    throw new AuthorizationError("Dữ liệu câu hỏi không tồn tại.", 404);
  }

  // Hard Invariant INV-03
  assertNotSelfApproval(active, question.created_by, submission.submitted_by);

  const [policy, cls] = await Promise.all([
    resolvePolicyForQuestion(question),
    classesRepo.findById(question.class_id),
  ]);

  const eligibility = evaluateReviewerEligibility(
    active,
    submission,
    question,
    policy,
    cls?.parent_id
  );
  if (!eligibility.allowed) {
    throw new AuthorizationError(
      eligibility.reason ?? "Bạn không có quyền phê duyệt câu hỏi này.",
      403,
      "APPROVAL_NOT_ALLOWED"
    );
  }

  const statusBefore = `${submission.status}:STEP_${submission.current_step}`;
  let statusAfter = "";

  if (input.action === "APPROVE") {
    const isPriest = active.roles.includes("PRIEST_APPROVER");
    const needsStep2 =
      submission.required_steps === 2 &&
      submission.current_step === 1 &&
      !(isPriest && (policy?.allow_priest_direct_approve ?? true));

    if (needsStep2) {
      // Advance to Step 2 (waiting for Priest)
      await approvalsRepo.updateSubmission(submission.id, {
        current_step: 2,
        status: "PENDING",
      });
      statusAfter = "PENDING:STEP_2_PRIEST";

      await approvalsRepo.appendApproval({
        submission_id: submission.id,
        question_id: question.id,
        question_version_id: version.id,
        step_number: 1,
        submitted_by: submission.submitted_by,
        reviewer_id: active.user.id,
        action: "APPROVE",
        reason: input.reason || "Đạt bước 1 – Chuyển Cha phê duyệt bổ sung.",
        status_before: statusBefore,
        status_after: statusAfter,
        ai_review_snapshot_json: "",
      });

      await logAudit({
        userId: active.user.id,
        userEmail: active.user.email,
        action: "QUESTION_APPROVE_STEP1",
        entityType: "Question",
        entityId: question.id,
        changes: { submissionId: submission.id, versionId: version.id },
      });

      await notifyRoleUsers(["PRIEST_APPROVER"], {
        type: "SUBMISSION_PENDING",
        title: `Cần Cha phê duyệt Bước 2 (${question.code})`,
        message: `Câu hỏi ${question.code} (${question.content_group}) đã qua bước 1 và đang chờ Cha phê duyệt chính thức.`,
        link_url: "/approvals",
      });

      return { finalApproved: false, statusAfter };
    }

    // Final Approval -> Official Question Bank!
    if (
      question.approved_version_id &&
      question.approved_version_id !== version.id
    ) {
      await questionsRepo.updateVersionStatus(
        question.approved_version_id,
        "SUPERSEDED"
      );
    }

    await questionsRepo.updateVersionStatus(version.id, "APPROVED");
    await questionsRepo.updateQuestion(question.id, {
      status: "APPROVED",
      approved_version_id: version.id,
      updated_by: active.user.id,
    });
    await approvalsRepo.updateSubmission(submission.id, {
      status: "APPROVED",
    });
    statusAfter = "APPROVED";

    await approvalsRepo.appendApproval({
      submission_id: submission.id,
      question_id: question.id,
      question_version_id: version.id,
      step_number: submission.current_step,
      submitted_by: submission.submitted_by,
      reviewer_id: active.user.id,
      action: "APPROVE",
      reason: input.reason || "Phê duyệt đưa vào ngân hàng chính thức.",
      status_before: statusBefore,
      status_after: statusAfter,
      ai_review_snapshot_json: "",
    });

    await logAudit({
      userId: active.user.id,
      userEmail: active.user.email,
      action: "QUESTION_APPROVE_FINAL",
      entityType: "Question",
      entityId: question.id,
      changes: { submissionId: submission.id, approvedVersionId: version.id },
    });

    await notificationsRepo.createMany([
      {
        user_id: submission.submitted_by,
        type: "APPROVED",
        title: `Câu hỏi ${question.code} đã được phê duyệt`,
        message: `${active.user.full_name} đã phê duyệt câu hỏi ${question.code} vào ngân hàng chính thức.`,
        link_url: "/my-questions",
      },
    ]);

    return { finalApproved: true, statusAfter };
  }

  // REJECT or REQUEST_REVISION
  const targetStatus =
    input.action === "REJECT" ? "REJECTED" : "REVISION_REQUIRED";
  statusAfter = targetStatus;

  await questionsRepo.updateVersionStatus(version.id, targetStatus);
  await approvalsRepo.updateSubmission(submission.id, {
    status: targetStatus,
  });

  // Preserve old approved_version_id if this was a revision of an already-approved question
  if (!question.approved_version_id) {
    await questionsRepo.updateQuestion(question.id, {
      status: targetStatus,
      updated_by: active.user.id,
    });
  }

  await approvalsRepo.appendApproval({
    submission_id: submission.id,
    question_id: question.id,
    question_version_id: version.id,
    step_number: submission.current_step,
    submitted_by: submission.submitted_by,
    reviewer_id: active.user.id,
    action: input.action,
    reason: input.reason.trim(),
    status_before: statusBefore,
    status_after: statusAfter,
    ai_review_snapshot_json: "",
  });

  await logAudit({
    userId: active.user.id,
    userEmail: active.user.email,
    action:
      input.action === "REJECT"
        ? "QUESTION_REJECT"
        : "QUESTION_REQUEST_REVISION",
    entityType: "Question",
    entityId: question.id,
    changes: { submissionId: submission.id, reason: input.reason.trim() },
  });

  await notificationsRepo.createMany([
    {
      user_id: submission.submitted_by,
      type: targetStatus,
      title:
        input.action === "REJECT"
          ? `Câu hỏi ${question.code} bị từ chối`
          : `Câu hỏi ${question.code} cần chỉnh sửa`,
      message: `Lý do: ${input.reason.trim()}`,
      link_url: "/my-questions",
    },
  ]);

  return { finalApproved: false, statusAfter };
}

