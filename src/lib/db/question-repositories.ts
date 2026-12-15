import crypto from "crypto";
import { createId, nowIso, toBool, toNumber } from "@/lib/utils";
import type {
  ApprovalAction,
  ApprovalPolicyRecord,
  ContentGroup,
  DifficultyLevel,
  NotificationRecord,
  QuestionApprovalRecord,
  QuestionOptionRecord,
  QuestionRecord,
  QuestionStatus,
  QuestionSubmissionRecord,
  QuestionType,
  QuestionVersionRecord,
} from "@/types/domain";
import { getTableStore } from "./index";
import type { RowObject } from "./store";

export function normalizeTextForHash(text: string): string {
  return text
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

export function computeQuestionHash(
  stemHtml: string,
  subjectId: string,
  classId: string
): string {
  const normalized = `${classId}|${subjectId}|${normalizeTextForHash(stemHtml)}`;
  return crypto.createHash("sha256").update(normalized).digest("hex").slice(0, 24);
}

function parseQuestion(r: RowObject): QuestionRecord {
  return {
    id: r.id,
    code: r.code,
    class_id: r.class_id,
    subject_id: r.subject_id,
    lesson_id: r.lesson_id || "",
    topic_id: r.topic_id || "",
    content_group: (r.content_group || "GENERAL") as ContentGroup,
    question_type: r.question_type as QuestionType,
    difficulty_level: r.difficulty_level as DifficultyLevel,
    status: (r.status || "DRAFT") as QuestionStatus,
    current_version_id: r.current_version_id || "",
    approved_version_id: r.approved_version_id || "",
    content_hash: r.content_hash || "",
    usage_count: toNumber(r.usage_count, 0),
    last_used_at: r.last_used_at || "",
    created_at: r.created_at,
    updated_at: r.updated_at,
    created_by: r.created_by,
    updated_by: r.updated_by,
  };
}

function parseVersion(r: RowObject): QuestionVersionRecord {
  return {
    id: r.id,
    question_id: r.question_id,
    version_number: toNumber(r.version_number, 1),
    stem_html: r.stem_html,
    passage_text: r.passage_text || "",
    scripture_citation: r.scripture_citation || "",
    answer_key_json: r.answer_key_json || "{}",
    explanation_html: r.explanation_html || "",
    rubric_json: r.rubric_json || "{}",
    suggested_points: toNumber(r.suggested_points, 1),
    source_reference: r.source_reference || "",
    notes: r.notes || "",
    attachment_ids_json: r.attachment_ids_json || "[]",
    version_status: (r.version_status || "DRAFT") as QuestionVersionRecord["version_status"],
    created_at: r.created_at,
    created_by: r.created_by,
  };
}

function parseOption(r: RowObject): QuestionOptionRecord {
  return {
    id: r.id,
    question_version_id: r.question_version_id,
    option_key: r.option_key,
    content_html: r.content_html,
    match_target_text: r.match_target_text || "",
    is_correct: toBool(r.is_correct),
    sort_order: toNumber(r.sort_order, 0),
    attachment_id: r.attachment_id || "",
    created_at: r.created_at,
  };
}

function parseSubmission(r: RowObject): QuestionSubmissionRecord {
  return {
    id: r.id,
    question_id: r.question_id,
    question_version_id: r.question_version_id,
    policy_id: r.policy_id,
    submitted_by: r.submitted_by,
    submitted_at: r.submitted_at,
    current_step: toNumber(r.current_step, 1),
    required_steps: toNumber(r.required_steps, 1),
    status: r.status as QuestionSubmissionRecord["status"],
    batch_import_id: r.batch_import_id || "",
    updated_at: r.updated_at,
  };
}

function parseApproval(r: RowObject): QuestionApprovalRecord {
  return {
    id: r.id,
    submission_id: r.submission_id,
    question_id: r.question_id,
    question_version_id: r.question_version_id,
    step_number: toNumber(r.step_number, 1),
    submitted_by: r.submitted_by,
    reviewer_id: r.reviewer_id,
    action: r.action as ApprovalAction,
    reason: r.reason || "",
    status_before: r.status_before,
    status_after: r.status_after,
    ai_review_snapshot_json: r.ai_review_snapshot_json || "",
    created_at: r.created_at,
  };
}

function parsePolicy(r: RowObject): ApprovalPolicyRecord {
  return {
    id: r.id,
    name: r.name,
    content_group: r.content_group as ContentGroup,
    class_id: r.class_id || "",
    subject_id: r.subject_id || "",
    step1_role_codes_json: r.step1_role_codes_json || "[]",
    requires_priest_step2: toBool(r.requires_priest_step2),
    allow_priest_direct_approve: toBool(r.allow_priest_direct_approve),
    is_active: toBool(r.is_active),
    created_at: r.created_at,
    updated_at: r.updated_at,
    updated_by: r.updated_by,
  };
}

function parseNotification(r: RowObject): NotificationRecord {
  return {
    id: r.id,
    user_id: r.user_id,
    type: r.type,
    title: r.title,
    message: r.message,
    link_url: r.link_url || "",
    is_read: toBool(r.is_read),
    created_at: r.created_at,
  };
}

export const questionsRepo = {
  async loadBankSnapshot() {
    const data = await getTableStore().getMany([
      "Questions",
      "QuestionVersions",
      "QuestionOptions",
      "QuestionSubmissions",
      "QuestionApprovals",
    ]);
    return {
      questions: data.Questions.map(parseQuestion),
      versions: data.QuestionVersions.map(parseVersion),
      options: data.QuestionOptions.map(parseOption),
      submissions: data.QuestionSubmissions.map(parseSubmission),
      approvals: data.QuestionApprovals.map(parseApproval),
    };
  },

  async listQuestions(): Promise<QuestionRecord[]> {
    const rows = await getTableStore().getAll("Questions");
    return rows.map(parseQuestion);
  },

  async findQuestionById(id: string): Promise<QuestionRecord | null> {
    const row = await getTableStore().findById("Questions", id);
    return row ? parseQuestion(row) : null;
  },

  /**
   * Hard Invariant INV-01: Official bank query ONLY returns questions with
   * status === "APPROVED" AND a valid approved_version_id.
   */
  async listApprovedQuestions(): Promise<QuestionRecord[]> {
    const all = await this.listQuestions();
    return all.filter(
      (q) => q.status === "APPROVED" && Boolean(q.approved_version_id)
    );
  },

  async insertQuestion(record: Omit<QuestionRecord, "id"> & { id?: string }): Promise<QuestionRecord> {
    const id = record.id ?? createId("qst");
    const row: RowObject = {
      id,
      code: record.code,
      class_id: record.class_id,
      subject_id: record.subject_id,
      lesson_id: record.lesson_id,
      topic_id: record.topic_id,
      content_group: record.content_group,
      question_type: record.question_type,
      difficulty_level: record.difficulty_level,
      status: record.status,
      current_version_id: record.current_version_id,
      approved_version_id: record.approved_version_id,
      content_hash: record.content_hash,
      usage_count: String(record.usage_count),
      last_used_at: record.last_used_at,
      created_at: record.created_at,
      updated_at: record.updated_at,
      created_by: record.created_by,
      updated_by: record.updated_by,
    };
    const saved = await getTableStore().insert("Questions", row);
    return parseQuestion(saved);
  },

  async updateQuestion(
    id: string,
    patch: Partial<
      Pick<
        QuestionRecord,
        | "class_id"
        | "subject_id"
        | "lesson_id"
        | "topic_id"
        | "content_group"
        | "question_type"
        | "difficulty_level"
        | "status"
        | "current_version_id"
        | "approved_version_id"
        | "content_hash"
        | "usage_count"
        | "last_used_at"
        | "updated_by"
      >
    >
  ): Promise<QuestionRecord | null> {
    const stringPatch: Partial<RowObject> = { updated_at: nowIso() };
    for (const [k, v] of Object.entries(patch)) {
      if (v !== undefined) stringPatch[k] = String(v);
    }
    const updated = await getTableStore().updateById("Questions", id, stringPatch);
    return updated ? parseQuestion(updated) : null;
  },

  async listVersionsByQuestion(questionId: string): Promise<QuestionVersionRecord[]> {
    const rows = await getTableStore().getAll("QuestionVersions");
    return rows
      .map(parseVersion)
      .filter((v) => v.question_id === questionId)
      .sort((a, b) => b.version_number - a.version_number);
  },

  async findVersionById(id: string): Promise<QuestionVersionRecord | null> {
    const row = await getTableStore().findById("QuestionVersions", id);
    return row ? parseVersion(row) : null;
  },

  async insertVersion(
    record: Omit<QuestionVersionRecord, "id"> & { id?: string }
  ): Promise<QuestionVersionRecord> {
    const id = record.id ?? createId("qvr");
    const row: RowObject = {
      id,
      question_id: record.question_id,
      version_number: String(record.version_number),
      stem_html: record.stem_html,
      passage_text: record.passage_text,
      scripture_citation: record.scripture_citation,
      answer_key_json: record.answer_key_json,
      explanation_html: record.explanation_html,
      rubric_json: record.rubric_json,
      suggested_points: String(record.suggested_points),
      source_reference: record.source_reference,
      notes: record.notes,
      attachment_ids_json: record.attachment_ids_json,
      version_status: record.version_status,
      created_at: record.created_at,
      created_by: record.created_by,
    };
    const saved = await getTableStore().insert("QuestionVersions", row);
    return parseVersion(saved);
  },

  async updateVersionStatus(
    id: string,
    versionStatus: QuestionVersionRecord["version_status"]
  ): Promise<QuestionVersionRecord | null> {
    const updated = await getTableStore().updateById("QuestionVersions", id, {
      version_status: versionStatus,
    });
    return updated ? parseVersion(updated) : null;
  },

  async listOptionsByVersion(versionId: string): Promise<QuestionOptionRecord[]> {
    const rows = await getTableStore().getAll("QuestionOptions");
    return rows
      .map(parseOption)
      .filter((o) => o.question_version_id === versionId)
      .sort((a, b) => a.sort_order - b.sort_order);
  },

  async insertOptions(
    options: Array<Omit<QuestionOptionRecord, "id" | "created_at">>
  ): Promise<QuestionOptionRecord[]> {
    if (options.length === 0) return [];
    const ts = nowIso();
    const rows: RowObject[] = options.map((opt) => ({
      id: createId("qop"),
      question_version_id: opt.question_version_id,
      option_key: opt.option_key,
      content_html: opt.content_html,
      match_target_text: opt.match_target_text,
      is_correct: String(opt.is_correct),
      sort_order: String(opt.sort_order),
      attachment_id: opt.attachment_id,
      created_at: ts,
    }));
    const saved = await getTableStore().insertMany("QuestionOptions", rows);
    return saved.map(parseOption);
  },
};

export const approvalsRepo = {
  async listPolicies(): Promise<ApprovalPolicyRecord[]> {
    const rows = await getTableStore().getAll("ApprovalPolicies");
    return rows.map(parsePolicy).filter((p) => p.is_active);
  },

  async listSubmissions(): Promise<QuestionSubmissionRecord[]> {
    const rows = await getTableStore().getAll("QuestionSubmissions");
    return rows
      .map(parseSubmission)
      .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at));
  },

  async findSubmissionById(id: string): Promise<QuestionSubmissionRecord | null> {
    const row = await getTableStore().findById("QuestionSubmissions", id);
    return row ? parseSubmission(row) : null;
  },

  async insertSubmission(
    record: Omit<QuestionSubmissionRecord, "id">
  ): Promise<QuestionSubmissionRecord> {
    const row: RowObject = {
      id: createId("subm"),
      question_id: record.question_id,
      question_version_id: record.question_version_id,
      policy_id: record.policy_id,
      submitted_by: record.submitted_by,
      submitted_at: record.submitted_at,
      current_step: String(record.current_step),
      required_steps: String(record.required_steps),
      status: record.status,
      batch_import_id: record.batch_import_id,
      updated_at: record.updated_at,
    };
    const saved = await getTableStore().insert("QuestionSubmissions", row);
    return parseSubmission(saved);
  },

  async updateSubmission(
    id: string,
    patch: Partial<Pick<QuestionSubmissionRecord, "current_step" | "status">>
  ): Promise<QuestionSubmissionRecord | null> {
    const stringPatch: Partial<RowObject> = { updated_at: nowIso() };
    if (patch.current_step !== undefined)
      stringPatch.current_step = String(patch.current_step);
    if (patch.status !== undefined) stringPatch.status = patch.status;
    const updated = await getTableStore().updateById(
      "QuestionSubmissions",
      id,
      stringPatch
    );
    return updated ? parseSubmission(updated) : null;
  },

  /** Append-only approval log. Never updated or deleted. */
  async appendApproval(
    record: Omit<QuestionApprovalRecord, "id" | "created_at">
  ): Promise<QuestionApprovalRecord> {
    const row: RowObject = {
      id: createId("apr"),
      submission_id: record.submission_id,
      question_id: record.question_id,
      question_version_id: record.question_version_id,
      step_number: String(record.step_number),
      submitted_by: record.submitted_by,
      reviewer_id: record.reviewer_id,
      action: record.action,
      reason: record.reason,
      status_before: record.status_before,
      status_after: record.status_after,
      ai_review_snapshot_json: record.ai_review_snapshot_json,
      created_at: nowIso(),
    };
    const saved = await getTableStore().insert("QuestionApprovals", row);
    return parseApproval(saved);
  },

  async listApprovalsByQuestion(
    questionId: string
  ): Promise<QuestionApprovalRecord[]> {
    const rows = await getTableStore().getAll("QuestionApprovals");
    return rows
      .map(parseApproval)
      .filter((a) => a.question_id === questionId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  },
};

export const notificationsRepo = {
  async createMany(
    items: Array<Omit<NotificationRecord, "id" | "is_read" | "created_at">>
  ): Promise<void> {
    if (items.length === 0) return;
    const ts = nowIso();
    const rows: RowObject[] = items.map((n) => ({
      id: createId("ntf"),
      user_id: n.user_id,
      type: n.type,
      title: n.title,
      message: n.message,
      link_url: n.link_url,
      is_read: "false",
      created_at: ts,
    }));
    await getTableStore().insertMany("Notifications", rows);
  },

  async listForUser(userId: string): Promise<NotificationRecord[]> {
    const rows = await getTableStore().getAll("Notifications");
    return rows
      .map(parseNotification)
      .filter((n) => n.user_id === userId)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  },
};

