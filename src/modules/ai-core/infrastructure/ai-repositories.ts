import { getTableStore } from "@/lib/db";
import type { RowObject } from "@/lib/db/store";
import { createId, nowIso, safeJsonParse, toBool, toNumber } from "@/lib/utils";
import type {
  AiAgentCode,
  AiAuditLogRecord,
  AiConfigRecord,
  AiFeedbackRating,
  AiFeedbackRecord,
  AiJobRecord,
  AiJobStatus,
  AiPromptRecord,
  AiPromptStatus,
  AiResultRecord,
  AiRuntimeSettings,
  AiUsageLogRecord,
} from "../domain/types";
import { redactSecrets } from "../domain/guards";

const DEFAULT_ENABLED_AGENTS: Record<AiAgentCode, boolean> = {
  QUESTION_CREATOR: true,
  QUESTION_REVIEWER: true,
  DUPLICATE_CLASSIFIER: true,
  BIBLE_KNOWLEDGE: true,
  DOCUMENT_READER: true,
  EXAM_BUILDER: true,
  ANALYTICS: true,
  LEARNING_ASSISTANT: true,
};

function parseConfig(r: RowObject): AiConfigRecord {
  return {
    id: r.id,
    key: r.key,
    value_json: r.value_json || "null",
    category: r.category || "GENERAL",
    description: r.description || "",
    updated_at: r.updated_at || "",
    updated_by: r.updated_by || "",
  };
}

function parsePrompt(r: RowObject): AiPromptRecord {
  return {
    id: r.id,
    agent_code: (r.agent_code || "QUESTION_CREATOR") as AiAgentCode,
    version: toNumber(r.version, 1),
    name: r.name || "",
    system_instruction: r.system_instruction || "",
    agent_instruction: r.agent_instruction || "",
    status: (r.status || "DRAFT") as AiPromptStatus,
    test_notes: r.test_notes || "",
    created_by: r.created_by || "",
    updated_by: r.updated_by || "",
    created_at: r.created_at || "",
    updated_at: r.updated_at || "",
  };
}

function parseJob(r: RowObject): AiJobRecord {
  return {
    id: r.id,
    idempotency_key: r.idempotency_key || "",
    agent_code: (r.agent_code || "QUESTION_CREATOR") as AiAgentCode,
    task_type: r.task_type || "",
    user_id: r.user_id || "",
    user_email: r.user_email || "",
    status: (r.status || "QUEUED") as AiJobStatus,
    progress: toNumber(r.progress, 0),
    retry_count: toNumber(r.retry_count, 0),
    input_summary: r.input_summary || "",
    error_message: r.error_message || "",
    provider: r.provider || "",
    model: r.model || "",
    started_at: r.started_at || "",
    completed_at: r.completed_at || "",
    created_at: r.created_at || "",
    updated_at: r.updated_at || "",
  };
}

function parseResult(r: RowObject): AiResultRecord {
  return {
    id: r.id,
    job_id: r.job_id || "",
    agent_code: (r.agent_code || "QUESTION_CREATOR") as AiAgentCode,
    result_json: r.result_json || "{}",
    citations_json: r.citations_json || "[]",
    validation_passed: toBool(r.validation_passed),
    created_at: r.created_at || "",
  };
}

function parseUsage(r: RowObject): AiUsageLogRecord {
  return {
    id: r.id,
    job_id: r.job_id || "",
    user_id: r.user_id || "",
    user_email: r.user_email || "",
    agent_code: (r.agent_code || "QUESTION_CREATOR") as AiAgentCode,
    provider: r.provider || "",
    model: r.model || "",
    input_tokens: toNumber(r.input_tokens, 0),
    output_tokens: toNumber(r.output_tokens, 0),
    estimated_cost_usd: toNumber(r.estimated_cost_usd, 0),
    latency_ms: toNumber(r.latency_ms, 0),
    created_at: r.created_at || "",
  };
}

function parseAudit(r: RowObject): AiAuditLogRecord {
  return {
    id: r.id,
    job_id: r.job_id || "",
    user_id: r.user_id || "",
    user_email: r.user_email || "",
    agent_code: (r.agent_code || "QUESTION_CREATOR") as AiAgentCode,
    action: r.action || "",
    status: (r.status || "SUCCESS") as AiAuditLogRecord["status"],
    sources_json: r.sources_json || "[]",
    write_action: r.write_action || "NONE",
    error_message: r.error_message || "",
    created_at: r.created_at || "",
  };
}

function parseFeedback(r: RowObject): AiFeedbackRecord {
  return {
    id: r.id,
    job_id: r.job_id || "",
    agent_code: (r.agent_code || "QUESTION_CREATOR") as AiAgentCode,
    rating: (r.rating || "OTHER") as AiFeedbackRating,
    comment: r.comment || "",
    user_id: r.user_id || "",
    user_email: r.user_email || "",
    created_at: r.created_at || "",
  };
}

export const aiConfigsRepo = {
  async list(): Promise<AiConfigRecord[]> {
    const rows = await getTableStore().getAll("AI_Configs");
    return rows.map(parseConfig);
  },

  async getRuntimeSettings(): Promise<AiRuntimeSettings> {
    const rows = await this.list();
    const map = new Map(rows.map((r) => [r.key, r.value_json]));
    const rawModel = safeJsonParse<string>(map.get("ai_model"), "gemini-2.5-flash");
    const legacyMap: Record<string, string> = {
      "gemini-4-hydrogen": "gemini-2.5-flash",
      "gemini-4-neon": "gemini-2.5-flash",
      "gemini-4-carbon": "gemini-2.5-pro",
      "gemini-3.8-flash": "gemini-2.5-flash",
    };
    return {
      provider: safeJsonParse<string>(map.get("ai_provider"), "gemini"),
      model: legacyMap[rawModel] ?? rawModel,
      dailyCostLimitUsd: safeJsonParse<number>(map.get("daily_cost_limit_usd"), 2.0),
      monthlyCostLimitUsd: safeJsonParse<number>(map.get("monthly_cost_limit_usd"), 30.0),
      dailyRequestsPerUser: safeJsonParse<number>(map.get("daily_requests_per_user"), 50),
      enabledAgents: {
        ...DEFAULT_ENABLED_AGENTS,
        ...safeJsonParse<Partial<Record<AiAgentCode, boolean>>>(
          map.get("enabled_agents"),
          {}
        ),
      },
    };
  },

  async upsert(
    key: string,
    value: unknown,
    category: string,
    description: string,
    updatedBy: string
  ): Promise<AiConfigRecord> {
    const store = getTableStore();
    const rows = await this.list();
    const existing = rows.find((r) => r.key === key);
    const ts = nowIso();
    const valueJson = JSON.stringify(value);

    if (existing) {
      const updated = await store.updateById("AI_Configs", existing.id, {
        value_json: valueJson,
        updated_at: ts,
        updated_by: updatedBy,
      });
      return parseConfig(updated!);
    }

    const inserted = await store.insert("AI_Configs", {
      id: createId("aic"),
      key,
      value_json: valueJson,
      category,
      description,
      updated_at: ts,
      updated_by: updatedBy,
    });
    return parseConfig(inserted);
  },
};

export const aiPromptsRepo = {
  async list(): Promise<AiPromptRecord[]> {
    const rows = await getTableStore().getAll("AI_Prompts");
    return rows
      .map(parsePrompt)
      .sort((a, b) =>
        a.agent_code === b.agent_code
          ? b.version - a.version
          : a.agent_code.localeCompare(b.agent_code)
      );
  },

  async getActiveForAgent(agentCode: AiAgentCode): Promise<AiPromptRecord | null> {
    const all = await this.list();
    return (
      all.find((p) => p.agent_code === agentCode && p.status === "ACTIVE") ?? null
    );
  },

  async createVersion(input: {
    agent_code: AiAgentCode;
    name: string;
    system_instruction: string;
    agent_instruction: string;
    test_notes?: string;
    activate?: boolean;
    actorId: string;
  }): Promise<AiPromptRecord> {
    const store = getTableStore();
    const existing = (await this.list()).filter(
      (p) => p.agent_code === input.agent_code
    );
    const nextVersion =
      existing.length > 0 ? Math.max(...existing.map((p) => p.version)) + 1 : 1;
    const ts = nowIso();

    if (input.activate) {
      for (const prev of existing.filter((p) => p.status === "ACTIVE")) {
        await store.updateById("AI_Prompts", prev.id, {
          status: "ARCHIVED",
          updated_at: ts,
          updated_by: input.actorId,
        });
      }
    }

    const saved = await store.insert("AI_Prompts", {
      id: createId("aip"),
      agent_code: input.agent_code,
      version: String(nextVersion),
      name: input.name.trim(),
      system_instruction: input.system_instruction.trim(),
      agent_instruction: input.agent_instruction.trim(),
      status: input.activate ? "ACTIVE" : "DRAFT",
      test_notes: input.test_notes?.trim() ?? "",
      created_by: input.actorId,
      updated_by: input.actorId,
      created_at: ts,
      updated_at: ts,
    });
    return parsePrompt(saved);
  },

  async activateVersion(promptId: string, actorId: string): Promise<AiPromptRecord | null> {
    const store = getTableStore();
    const all = await this.list();
    const target = all.find((p) => p.id === promptId);
    if (!target) return null;
    const ts = nowIso();

    for (const prev of all.filter(
      (p) => p.agent_code === target.agent_code && p.status === "ACTIVE" && p.id !== target.id
    )) {
      await store.updateById("AI_Prompts", prev.id, {
        status: "ARCHIVED",
        updated_at: ts,
        updated_by: actorId,
      });
    }

    const updated = await store.updateById("AI_Prompts", target.id, {
      status: "ACTIVE",
      updated_at: ts,
      updated_by: actorId,
    });
    return updated ? parsePrompt(updated) : null;
  },
};

export const aiJobsRepo = {
  async listRecent(limit = 200): Promise<AiJobRecord[]> {
    const rows = await getTableStore().getAll("AI_Jobs");
    return rows
      .map(parseJob)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, limit);
  },

  async findById(id: string): Promise<AiJobRecord | null> {
    const row = await getTableStore().findById("AI_Jobs", id);
    return row ? parseJob(row) : null;
  },

  async findByIdempotencyKey(key: string): Promise<AiJobRecord | null> {
    if (!key) return null;
    const rows = await getTableStore().getAll("AI_Jobs");
    const found = rows.find((r) => r.idempotency_key === key);
    return found ? parseJob(found) : null;
  },

  async create(input: {
    idempotency_key?: string;
    agent_code: AiAgentCode;
    task_type: string;
    user_id: string;
    user_email: string;
    input_summary: string;
    provider: string;
    model: string;
  }): Promise<AiJobRecord> {
    const ts = nowIso();
    const saved = await getTableStore().insert("AI_Jobs", {
      id: createId("aij"),
      idempotency_key: input.idempotency_key ?? "",
      agent_code: input.agent_code,
      task_type: input.task_type,
      user_id: input.user_id,
      user_email: input.user_email,
      status: "QUEUED",
      progress: "0",
      retry_count: "0",
      input_summary: redactSecrets(input.input_summary).slice(0, 300),
      error_message: "",
      provider: input.provider,
      model: input.model,
      started_at: "",
      completed_at: "",
      created_at: ts,
      updated_at: ts,
    });
    return parseJob(saved);
  },

  async update(
    id: string,
    patch: Partial<{
      status: AiJobStatus;
      progress: number;
      retry_count: number;
      error_message: string;
      provider: string;
      model: string;
      started_at: string;
      completed_at: string;
    }>
  ): Promise<AiJobRecord | null> {
    const data: Partial<RowObject> = { updated_at: nowIso() };
    if (patch.status !== undefined) data.status = patch.status;
    if (patch.progress !== undefined) data.progress = String(patch.progress);
    if (patch.retry_count !== undefined) data.retry_count = String(patch.retry_count);
    if (patch.error_message !== undefined) {
      data.error_message = redactSecrets(patch.error_message).slice(0, 500);
    }
    if (patch.provider !== undefined) data.provider = patch.provider;
    if (patch.model !== undefined) data.model = patch.model;
    if (patch.started_at !== undefined) data.started_at = patch.started_at;
    if (patch.completed_at !== undefined) data.completed_at = patch.completed_at;
    const updated = await getTableStore().updateById("AI_Jobs", id, data);
    return updated ? parseJob(updated) : null;
  },
};

export const aiResultsRepo = {
  async save(input: {
    job_id: string;
    agent_code: AiAgentCode;
    result: unknown;
    citations?: unknown[];
    validation_passed: boolean;
  }): Promise<AiResultRecord> {
    const saved = await getTableStore().insert("AI_Results", {
      id: createId("air"),
      job_id: input.job_id,
      agent_code: input.agent_code,
      result_json: JSON.stringify(input.result ?? {}),
      citations_json: JSON.stringify(input.citations ?? []),
      validation_passed: String(input.validation_passed),
      created_at: nowIso(),
    });
    return parseResult(saved);
  },

  async findByJobId(jobId: string): Promise<AiResultRecord | null> {
    const rows = await getTableStore().getAll("AI_Results");
    const found = rows.find((r) => r.job_id === jobId);
    return found ? parseResult(found) : null;
  },
};

export const aiUsageRepo = {
  async record(input: {
    job_id: string;
    user_id: string;
    user_email: string;
    agent_code: AiAgentCode;
    provider: string;
    model: string;
    input_tokens: number;
    output_tokens: number;
    estimated_cost_usd: number;
    latency_ms: number;
  }): Promise<AiUsageLogRecord> {
    const saved = await getTableStore().insert("AI_Usage_Logs", {
      id: createId("aiu"),
      job_id: input.job_id,
      user_id: input.user_id,
      user_email: input.user_email,
      agent_code: input.agent_code,
      provider: input.provider,
      model: input.model,
      input_tokens: String(input.input_tokens),
      output_tokens: String(input.output_tokens),
      estimated_cost_usd: String(Number(input.estimated_cost_usd.toFixed(6))),
      latency_ms: String(input.latency_ms),
      created_at: nowIso(),
    });
    return parseUsage(saved);
  },

  async listAll(): Promise<AiUsageLogRecord[]> {
    const rows = await getTableStore().getAll("AI_Usage_Logs");
    return rows
      .map(parseUsage)
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  },
};

export const aiAuditRepo = {
  async record(input: {
    job_id?: string;
    user_id: string;
    user_email: string;
    agent_code: AiAgentCode;
    action: string;
    status: "SUCCESS" | "BLOCKED" | "FAILED";
    sources?: string[];
    write_action?: string;
    error_message?: string;
  }): Promise<AiAuditLogRecord> {
    const saved = await getTableStore().insert("AI_Audit_Logs", {
      id: createId("aia"),
      job_id: input.job_id ?? "",
      user_id: input.user_id,
      user_email: input.user_email,
      agent_code: input.agent_code,
      action: input.action,
      status: input.status,
      sources_json: JSON.stringify(input.sources ?? []),
      write_action: input.write_action ?? "NONE",
      error_message: redactSecrets(input.error_message ?? "").slice(0, 400),
      created_at: nowIso(),
    });
    return parseAudit(saved);
  },

  async listRecent(limit = 300): Promise<AiAuditLogRecord[]> {
    const rows = await getTableStore().getAll("AI_Audit_Logs");
    return rows
      .map(parseAudit)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, limit);
  },
};

export const aiFeedbackRepo = {
  async create(input: {
    job_id: string;
    agent_code: AiAgentCode;
    rating: AiFeedbackRating;
    comment: string;
    user_id: string;
    user_email: string;
  }): Promise<AiFeedbackRecord> {
    const saved = await getTableStore().insert("AI_Feedback", {
      id: createId("aif"),
      job_id: input.job_id,
      agent_code: input.agent_code,
      rating: input.rating,
      comment: redactSecrets(input.comment).trim().slice(0, 1000),
      user_id: input.user_id,
      user_email: input.user_email,
      created_at: nowIso(),
    });
    return parseFeedback(saved);
  },

  async listRecent(limit = 200): Promise<AiFeedbackRecord[]> {
    const rows = await getTableStore().getAll("AI_Feedback");
    return rows
      .map(parseFeedback)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .slice(0, limit);
  },
};

export interface AiReviewRecord {
  id: string;
  question_id: string;
  question_version_id: string;
  job_id: string;
  ai_status: "PASS" | "WARNING" | "FAIL" | "NEEDS_HUMAN_REVIEW";
  scores_json: string;
  issues_json: string;
  suggestions_json: string;
  reviewed_by_user_id: string;
  created_at: string;
}

export const aiReviewsRepo = {
  async save(input: {
    question_id?: string;
    question_version_id?: string;
    job_id: string;
    ai_status: AiReviewRecord["ai_status"];
    scores: unknown;
    issues: unknown;
    suggestions: unknown;
    reviewed_by_user_id: string;
  }): Promise<AiReviewRecord> {
    const saved = await getTableStore().insert("AI_Reviews", {
      id: createId("aiv"),
      question_id: input.question_id ?? "",
      question_version_id: input.question_version_id ?? "",
      job_id: input.job_id,
      ai_status: input.ai_status,
      scores_json: JSON.stringify(input.scores ?? {}),
      issues_json: JSON.stringify(input.issues ?? []),
      suggestions_json: JSON.stringify(input.suggestions ?? []),
      reviewed_by_user_id: input.reviewed_by_user_id,
      created_at: nowIso(),
    });
    return {
      id: saved.id,
      question_id: saved.question_id || "",
      question_version_id: saved.question_version_id || "",
      job_id: saved.job_id || "",
      ai_status: (saved.ai_status || "NEEDS_HUMAN_REVIEW") as AiReviewRecord["ai_status"],
      scores_json: saved.scores_json || "{}",
      issues_json: saved.issues_json || "[]",
      suggestions_json: saved.suggestions_json || "[]",
      reviewed_by_user_id: saved.reviewed_by_user_id || "",
      created_at: saved.created_at || "",
    };
  },

  async listByQuestion(questionId: string): Promise<AiReviewRecord[]> {
    const rows = await getTableStore().getAll("AI_Reviews");
    return rows
      .filter((r) => r.question_id === questionId)
      .map((r) => ({
        id: r.id,
        question_id: r.question_id || "",
        question_version_id: r.question_version_id || "",
        job_id: r.job_id || "",
        ai_status: (r.ai_status || "NEEDS_HUMAN_REVIEW") as AiReviewRecord["ai_status"],
        scores_json: r.scores_json || "{}",
        issues_json: r.issues_json || "[]",
        suggestions_json: r.suggestions_json || "[]",
        reviewed_by_user_id: r.reviewed_by_user_id || "",
        created_at: r.created_at || "",
      }))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  },
};

