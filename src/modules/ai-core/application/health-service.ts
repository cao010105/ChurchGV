import { nowIso } from "@/lib/utils";
import type { ActorContext } from "@/types/domain";
import { AiPermissionGuard } from "../domain/guards";
import { classifyAiError, type AiErrorCode } from "../domain/errors";
import {
  AI_AGENTS_CATALOG,
  type AiAgentCode,
  type ILlmProvider,
} from "../domain/types";
import { aiAuditRepo, aiConfigsRepo } from "../infrastructure/ai-repositories";
import {
  AiProviderManager,
  normalizeGeminiModelId,
} from "../infrastructure/provider-manager";
import { AiPromptManager } from "./prompt-manager";

export type AgentHealthStatus =
  | "READY"
  | "ACTIVE"
  | "DEGRADED"
  | "ERROR"
  | "DISABLED"
  | "NOT_CONFIGURED";

export interface AgentHealthResult {
  agentCode: AiAgentCode;
  name: string;
  status: AgentHealthStatus;
  ok: boolean;
  provider: string;
  model: string;
  latencyMs: number;
  inputTokens: number;
  outputTokens: number;
  errorCode?: AiErrorCode;
  message: string;
  checkedAt: string;
}

export interface SystemHealthReport {
  overallStatus: AgentHealthStatus;
  providerConfigured: boolean;
  provider: string;
  model: string;
  checkedAt: string;
  latencyMs: number;
  readyCount: number;
  totalAgents: number;
  agents: AgentHealthResult[];
}

const AGENT_SMOKE_PROMPTS: Record<AiAgentCode, string> = {
  QUESTION_CREATOR:
    "Kiểm tra kết nối Trợ lý Tạo câu hỏi. Trả lời ngắn gọn: 'OK_CREATOR'.",
  QUESTION_REVIEWER:
    "Kiểm tra kết nối Trợ lý Kiểm tra chất lượng. Trả lời ngắn gọn: 'OK_REVIEWER'.",
  DUPLICATE_CLASSIFIER:
    "Kiểm tra kết nối Trợ lý Phát hiện trùng lặp. Trả lời ngắn gọn: 'OK_DUPLICATE'.",
  BIBLE_KNOWLEDGE:
    "Kiểm tra kết nối Trợ lý Kinh Thánh & Giáo lý. Trả lời ngắn gọn: 'OK_BIBLE'.",
  DOCUMENT_READER:
    "Kiểm tra kết nối Trợ lý Đọc tài liệu. Trả lời ngắn gọn: 'OK_READER'.",
  EXAM_BUILDER:
    "Kiểm tra kết nối Trợ lý Xây dựng Đề thi. Trả lời ngắn gọn: 'OK_EXAM'.",
  ANALYTICS:
    "Kiểm tra kết nối Trợ lý Phân tích & Báo cáo. Trả lời ngắn gọn: 'OK_ANALYTICS'.",
  LEARNING_ASSISTANT:
    "Kiểm tra kết nối Trợ lý Giảng dạy & Ôn tập. Trả lời ngắn gọn: 'OK_LEARNING'.",
};

export class AiHealthService {
  static async checkSingleAgent(
    actor: ActorContext | null,
    agentCode: AiAgentCode,
    options?: { providerOverride?: ILlmProvider }
  ): Promise<AgentHealthResult> {
    const meta =
      AI_AGENTS_CATALOG.find((a) => a.code === agentCode) ??
      AI_AGENTS_CATALOG[0];
    const settings = await aiConfigsRepo.getRuntimeSettings();
    const resolvedModel = normalizeGeminiModelId(settings.model);
    const checkedAt = nowIso();

    if (settings.enabledAgents[agentCode] === false) {
      return {
        agentCode,
        name: meta.name,
        status: "DISABLED",
        ok: false,
        provider: settings.provider.toUpperCase(),
        model: resolvedModel,
        latencyMs: 0,
        inputTokens: 0,
        outputTokens: 0,
        message: "Trợ lý đang bị tắt trong cấu hình hệ thống.",
        checkedAt,
      };
    }

    try {
      AiPermissionGuard.assertCanUseAgent(actor, agentCode, settings, "VIEW");
    } catch (err) {
      const classified = classifyAiError(err, {
        agentCode,
        model: resolvedModel,
      });
      return {
        agentCode,
        name: meta.name,
        status: "ERROR",
        ok: false,
        provider: settings.provider.toUpperCase(),
        model: resolvedModel,
        latencyMs: 0,
        inputTokens: 0,
        outputTokens: 0,
        errorCode: "PERMISSION_ERROR",
        message: classified.details.message,
        checkedAt,
      };
    }

    const provider =
      options?.providerOverride ??
      AiProviderManager.resolve(settings.provider, resolvedModel);

    if (!options?.providerOverride && provider.name === "LOCAL_FALLBACK") {
      return {
        agentCode,
        name: meta.name,
        status: "NOT_CONFIGURED",
        ok: false,
        provider: provider.name,
        model: "heuristic-local-v1",
        latencyMs: 0,
        inputTokens: 0,
        outputTokens: 0,
        errorCode: "INVALID_API_KEY",
        message:
          "Chưa cấu hình GOOGLE_GENERATIVE_AI_API_KEY trên máy chủ.",
        checkedAt,
      };
    }

    const started = Date.now();
    try {
      const assembled = await AiPromptManager.assemble({
        agentCode,
        taskInstruction:
          "Đây là kiểm tra kết nối hệ thống (Health Check). Không tạo dữ liệu giả, chỉ xác nhận sẵn sàng.",
        userInput: AGENT_SMOKE_PROMPTS[agentCode],
      });

      const res = await provider.generate({
        systemInstruction: assembled.systemInstruction,
        userPrompt: assembled.userPrompt,
        model: resolvedModel,
        temperature: 0,
        timeoutMs: 15_000,
      });

      if (actor) {
        await aiAuditRepo.record({
          user_id: actor.user.id,
          user_email: actor.user.email,
          agent_code: agentCode,
          action: "AI_HEALTH_CHECK",
          status: "SUCCESS",
          write_action: `Kiểm tra hoạt động (${res.model}, ${res.latencyMs}ms)`,
        });
      }

      return {
        agentCode,
        name: meta.name,
        status: "READY",
        ok: true,
        provider: res.provider,
        model: res.model,
        latencyMs: res.latencyMs || Date.now() - started,
        inputTokens: res.inputTokens,
        outputTokens: res.outputTokens,
        message: `Kết nối thành công (${res.model})`,
        checkedAt,
      };
    } catch (err) {
      const classified = classifyAiError(err, {
        agentCode,
        model: resolvedModel,
      });

      if (actor) {
        await aiAuditRepo.record({
          user_id: actor.user.id,
          user_email: actor.user.email,
          agent_code: agentCode,
          action: "AI_HEALTH_CHECK",
          status: "FAILED",
          error_message: `[${classified.details.code}] ${classified.details.message}`,
        });
      }

      return {
        agentCode,
        name: meta.name,
        status:
          classified.details.code === "RATE_LIMIT_ERROR" ||
          classified.details.code === "TIMEOUT_ERROR"
            ? "DEGRADED"
            : "ERROR",
        ok: false,
        provider: provider.name,
        model: resolvedModel,
        latencyMs: Date.now() - started,
        inputTokens: 0,
        outputTokens: 0,
        errorCode: classified.details.code,
        message: classified.details.message,
        checkedAt,
      };
    }
  }

  static async checkAllSystem(
    actor: ActorContext | null,
    options?: { providerOverride?: ILlmProvider }
  ): Promise<SystemHealthReport> {
    const started = Date.now();
    const settings = await aiConfigsRepo.getRuntimeSettings();
    const resolvedModel = normalizeGeminiModelId(settings.model);
    const providerConfigured = Boolean(
      options?.providerOverride ||
        process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()
    );

    // Run 1 live provider probe first so we don't burn 8 parallel calls against rate limits,
    // then verify each agent's RBAC + Prompt Assembly + Feature Flag individually.
    const probeResult = await this.checkSingleAgent(
      actor,
      "QUESTION_CREATOR",
      options
    );

    const agents: AgentHealthResult[] = [probeResult];

    for (const meta of AI_AGENTS_CATALOG) {
      if (meta.code === "QUESTION_CREATOR") continue;

      if (settings.enabledAgents[meta.code] === false) {
        agents.push({
          agentCode: meta.code,
          name: meta.name,
          status: "DISABLED",
          ok: false,
          provider: probeResult.provider,
          model: probeResult.model,
          latencyMs: 0,
          inputTokens: 0,
          outputTokens: 0,
          message: "Trợ lý đang tắt trong cấu hình.",
          checkedAt: probeResult.checkedAt,
        });
        continue;
      }

      try {
        AiPermissionGuard.assertCanUseAgent(actor, meta.code, settings, "VIEW");
        await AiPromptManager.assemble({
          agentCode: meta.code,
          taskInstruction: "Kiểm tra Prompt & Phân quyền.",
          userInput: AGENT_SMOKE_PROMPTS[meta.code],
        });

        agents.push({
          agentCode: meta.code,
          name: meta.name,
          status: probeResult.status,
          ok: probeResult.ok,
          provider: probeResult.provider,
          model: probeResult.model,
          latencyMs: probeResult.latencyMs,
          inputTokens: probeResult.inputTokens,
          outputTokens: probeResult.outputTokens,
          errorCode: probeResult.errorCode,
          message: probeResult.ok
            ? `Sẵn sàng (${probeResult.model})`
            : probeResult.message,
          checkedAt: probeResult.checkedAt,
        });
      } catch (err) {
        const classified = classifyAiError(err, {
          agentCode: meta.code,
          model: resolvedModel,
        });
        agents.push({
          agentCode: meta.code,
          name: meta.name,
          status: "ERROR",
          ok: false,
          provider: probeResult.provider,
          model: resolvedModel,
          latencyMs: 0,
          inputTokens: 0,
          outputTokens: 0,
          errorCode: classified.details.code,
          message: classified.details.message,
          checkedAt: probeResult.checkedAt,
        });
      }
    }

    const readyCount = agents.filter((a) => a.status === "READY").length;
    const overallStatus: AgentHealthStatus = !providerConfigured
      ? "NOT_CONFIGURED"
      : readyCount === agents.length
        ? "READY"
        : readyCount > 0
          ? "DEGRADED"
          : probeResult.status;

    return {
      overallStatus,
      providerConfigured,
      provider: probeResult.provider,
      model: probeResult.model,
      checkedAt: probeResult.checkedAt,
      latencyMs: Date.now() - started,
      readyCount,
      totalAgents: agents.length,
      agents,
    };
  }
}

