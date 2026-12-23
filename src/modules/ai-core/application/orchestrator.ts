import type { ScopeTarget } from "@/lib/rbac/authorization";
import { nowIso, safeJsonParse } from "@/lib/utils";
import type { ActorContext, PermissionAction } from "@/types/domain";
import {
  AiApprovalGuard,
  AiPermissionGuard,
  PromptInjectionGuard,
} from "../domain/guards";
import { AiServiceError, classifyAiError } from "../domain/errors";
import {
  AI_AGENTS_CATALOG,
  type AiAgentCode,
  type AiJobRecord,
  type AiRuntimeSettings,
  type ILlmProvider,
} from "../domain/types";
import {
  aiAuditRepo,
  aiConfigsRepo,
  aiFeedbackRepo,
  aiJobsRepo,
  aiResultsRepo,
} from "../infrastructure/ai-repositories";
import { AiProviderManager } from "../infrastructure/provider-manager";
import { AiCostManager } from "./cost-manager";
import { AiPromptManager } from "./prompt-manager";

export interface ExecuteAiTaskInput<TOutput = unknown> {
  actor: ActorContext | null;
  agentCode: AiAgentCode;
  taskType: string;
  requiredPermission?: PermissionAction;
  scope?: ScopeTarget;
  idempotencyKey?: string;
  taskInstruction: string;
  userInput: string;
  retrievedContext?: string;
  sources?: string[];
  responseMimeType?: "application/json" | "text/plain";
  temperature?: number;
  timeoutMs?: number;
  maxRetries?: number;
  writeActionLabel?: string;
  parseOutput?: (rawText: string) => TOutput;
  providerOverride?: ILlmProvider;
}

export interface ExecuteAiTaskResult<TOutput = unknown> {
  job: AiJobRecord;
  output: TOutput;
  rawText: string;
  reusedFromIdempotency: boolean;
  provider: string;
  model: string;
}

export class AiCoreOrchestrator {
  /**
   * Single central entry point for all AI Agent executions.
   * Enforces: Feature Flag -> RBAC & Scope -> Approval Guard -> Prompt Injection ->
   * Cost/Quota -> Idempotency -> Prompt Assembly -> Retry & Timeout -> Audit & Usage Logging.
   */
  static async execute<TOutput = string>(
    input: ExecuteAiTaskInput<TOutput>
  ): Promise<ExecuteAiTaskResult<TOutput>> {
    const settings = await aiConfigsRepo.getRuntimeSettings();

    // 1. Permission & Agent Guard
    const active = AiPermissionGuard.assertCanUseAgent(
      input.actor,
      input.agentCode,
      settings,
      input.requiredPermission ?? "CREATE",
      input.scope
    );

    // 2. Governance Guard
    try {
      AiApprovalGuard.assertActionAllowed(input.taskType);
    } catch (err) {
      await aiAuditRepo.record({
        user_id: active.user.id,
        user_email: active.user.email,
        agent_code: input.agentCode,
        action: input.taskType,
        status: "BLOCKED",
        error_message: err instanceof Error ? err.message : "Hành động bị cấm bởi quy trình phê duyệt.",
      });
      throw err;
    }

    // 3. Prompt Injection Guard
    try {
      PromptInjectionGuard.assertSafeUserInput(input.userInput);
    } catch (err) {
      await aiAuditRepo.record({
        user_id: active.user.id,
        user_email: active.user.email,
        agent_code: input.agentCode,
        action: input.taskType,
        status: "BLOCKED",
        error_message: err instanceof Error ? err.message : "Phát hiện Prompt Injection.",
      });
      throw err;
    }

    // 4. Idempotency check (avoid duplicate paid LLM calls on retries/double-clicks)
    if (input.idempotencyKey) {
      const existingJob = await aiJobsRepo.findByIdempotencyKey(input.idempotencyKey);
      if (existingJob && existingJob.status === "COMPLETED") {
        const existingResult = await aiResultsRepo.findByJobId(existingJob.id);
        if (existingResult) {
          const parsed = safeJsonParse<TOutput>(
            existingResult.result_json,
            existingResult.result_json as unknown as TOutput
          );
          return {
            job: existingJob,
            output: parsed,
            rawText: existingResult.result_json,
            reusedFromIdempotency: true,
            provider: existingJob.provider,
            model: existingJob.model,
          };
        }
      }
    }

    // 5. Cost & Quota check
    await AiCostManager.assertWithinQuota(active.user.id, settings);

    // 6. Resolve provider & create QUEUED job
    const provider =
      input.providerOverride ??
      AiProviderManager.resolve(settings.provider, settings.model);

    const job = await aiJobsRepo.create({
      idempotency_key: input.idempotencyKey,
      agent_code: input.agentCode,
      task_type: input.taskType,
      user_id: active.user.id,
      user_email: active.user.email,
      input_summary: input.userInput.slice(0, 200),
      provider: provider.name,
      model: settings.model,
    });

    await aiJobsRepo.update(job.id, {
      status: "PROCESSING",
      progress: 20,
      started_at: nowIso(),
    });

    // 7. Assemble 5-layer prompt
    const assembled = await AiPromptManager.assemble({
      agentCode: input.agentCode,
      taskInstruction: input.taskInstruction,
      retrievedContext: input.retrievedContext,
      userInput: input.userInput,
    });

    // 8. Execute with bounded retries & timeout
    // GeminiCoreProvider already performs internal retry + multi-model fallback within its budget.
    const defaultRetries = provider.name === "GEMINI" ? 0 : 1;
    const maxRetries = Math.min(Math.max(input.maxRetries ?? defaultRetries, 0), 3);
    let lastError: unknown = null;
    let attempt = 0;

    while (attempt <= maxRetries) {
      try {
        const response = await provider.generate({
          systemInstruction: assembled.systemInstruction,
          userPrompt: assembled.userPrompt,
          model: settings.model,
          responseMimeType: input.responseMimeType,
          temperature: input.temperature,
          timeoutMs: input.timeoutMs ?? 45_000,
        });

        const parsedOutput = input.parseOutput
          ? input.parseOutput(response.text)
          : (response.text as unknown as TOutput);

        await aiResultsRepo.save({
          job_id: job.id,
          agent_code: input.agentCode,
          result: parsedOutput,
          citations: input.sources ?? [],
          validation_passed: true,
        });

        await AiCostManager.recordUsage({
          jobId: job.id,
          userId: active.user.id,
          userEmail: active.user.email,
          agentCode: input.agentCode,
          provider: response.provider,
          model: response.model,
          inputTokens: response.inputTokens,
          outputTokens: response.outputTokens,
          latencyMs: response.latencyMs,
        });

        const completedJob =
          (await aiJobsRepo.update(job.id, {
            status: "COMPLETED",
            progress: 100,
            retry_count: attempt,
            provider: response.provider,
            model: response.model,
            completed_at: nowIso(),
          })) ?? job;

        await aiAuditRepo.record({
          job_id: job.id,
          user_id: active.user.id,
          user_email: active.user.email,
          agent_code: input.agentCode,
          action: input.taskType,
          status: "SUCCESS",
          sources: input.sources ?? [],
          write_action: input.writeActionLabel ?? "NONE",
        });

        return {
          job: completedJob,
          output: parsedOutput,
          rawText: response.text,
          reusedFromIdempotency: false,
          provider: response.provider,
          model: response.model,
        };
      } catch (err) {
        lastError = err;
        attempt += 1;
        if (attempt <= maxRetries) {
          await aiJobsRepo.update(job.id, { retry_count: attempt });
        }
      }
    }

    const errObj = classifyAiError(lastError, {
      agentCode: input.agentCode,
      model: settings.model,
      requestId: job.id,
    });
    const errMsg = `[${errObj.details.code}] ${errObj.details.message}`;

    await aiJobsRepo.update(job.id, {
      status: "FAILED",
      retry_count: maxRetries,
      error_message: errMsg,
      completed_at: nowIso(),
    });

    await aiAuditRepo.record({
      job_id: job.id,
      user_id: active.user.id,
      user_email: active.user.email,
      agent_code: input.agentCode,
      action: input.taskType,
      status: "FAILED",
      error_message: errMsg,
    });

    throw errObj;
  }

  static async getDashboardData(actor: ActorContext | null) {
    AiPermissionGuard.assertAiCenterEnabled();
    const settings = await aiConfigsRepo.getRuntimeSettings();
    const active = AiPermissionGuard.assertCanUseAgent(
      actor,
      "ANALYTICS",
      {
        ...settings,
        enabledAgents: {
          QUESTION_CREATOR: true,
          QUESTION_REVIEWER: true,
          DUPLICATE_CLASSIFIER: true,
          BIBLE_KNOWLEDGE: true,
          DOCUMENT_READER: true,
          EXAM_BUILDER: true,
          ANALYTICS: true,
          LEARNING_ASSISTANT: true,
        },
      },
      "VIEW"
    );

    const [jobs, usage, audits, feedback] = await Promise.all([
      aiJobsRepo.listRecent(100),
      AiCostManager.getUsageSummary(),
      aiAuditRepo.listRecent(100),
      aiFeedbackRepo.listRecent(50),
    ]);

    const completedJobs = jobs.filter((j) => j.status === "COMPLETED").length;
    const failedJobs = jobs.filter((j) => j.status === "FAILED").length;
    const blockedCount = audits.filter((a) => a.status === "BLOCKED").length;

    return {
      providerConfigured: Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()),
      settings,
      stats: {
        totalJobs: jobs.length,
        completedJobs,
        failedJobs,
        blockedCount,
        totalTokens: usage.totalInputTokens + usage.totalOutputTokens,
        todayCostUsd: usage.todayCostUsd,
        monthCostUsd: usage.monthCostUsd,
        feedbackCount: feedback.length,
      },
      agents: AI_AGENTS_CATALOG.map((meta) => ({
        ...meta,
        enabled: settings.enabledAgents[meta.code] !== false,
      })),
      recentJobs: jobs.slice(0, 20),
      recentAudits: audits,
      usage,
      actorEmail: active.user.email,
    };
  }

  static async updateSettings(
    actor: ActorContext | null,
    patch: Partial<AiRuntimeSettings>
  ): Promise<AiRuntimeSettings> {
    const active = AiPermissionGuard.assertCanManageAi(actor);

    if (patch.provider !== undefined) {
      await aiConfigsRepo.upsert(
        "ai_provider",
        patch.provider,
        "PROVIDER",
        "Nhà cung cấp mô hình AI chính.",
        active.user.id
      );
    }
    if (patch.model !== undefined) {
      await aiConfigsRepo.upsert(
        "ai_model",
        patch.model,
        "PROVIDER",
        "Mô hình AI đang sử dụng.",
        active.user.id
      );
    }
    if (patch.dailyCostLimitUsd !== undefined) {
      await aiConfigsRepo.upsert(
        "daily_cost_limit_usd",
        Number(patch.dailyCostLimitUsd),
        "QUOTA",
        "Giới hạn chi phí AI tối đa mỗi ngày (USD).",
        active.user.id
      );
    }
    if (patch.monthlyCostLimitUsd !== undefined) {
      await aiConfigsRepo.upsert(
        "monthly_cost_limit_usd",
        Number(patch.monthlyCostLimitUsd),
        "QUOTA",
        "Giới hạn chi phí AI tối đa mỗi tháng (USD).",
        active.user.id
      );
    }
    if (patch.dailyRequestsPerUser !== undefined) {
      await aiConfigsRepo.upsert(
        "daily_requests_per_user",
        Number(patch.dailyRequestsPerUser),
        "QUOTA",
        "Số yêu cầu AI tối đa mỗi người dùng mỗi ngày.",
        active.user.id
      );
    }
    if (patch.enabledAgents !== undefined) {
      await aiConfigsRepo.upsert(
        "enabled_agents",
        patch.enabledAgents,
        "AGENTS",
        "Trạng thái bật/tắt của 8 Trợ lý AI.",
        active.user.id
      );
    }

    await aiAuditRepo.record({
      user_id: active.user.id,
      user_email: active.user.email,
      agent_code: "ANALYTICS",
      action: "AI_SETTINGS_UPDATE",
      status: "SUCCESS",
      write_action: "Cập nhật cấu hình AI & hạn mức",
    });

    return aiConfigsRepo.getRuntimeSettings();
  }
}

