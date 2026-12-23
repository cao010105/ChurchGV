import { beforeEach, describe, expect, it } from "vitest";
import { setTableStoreForTests } from "@/lib/db";
import { MemoryTableStore } from "@/lib/db/memory-store";
import { rbacRepo, usersRepo } from "@/lib/db/repositories";
import { loadActorContextByEmail } from "@/lib/rbac/authorization";
import { AiCostManager } from "@/modules/ai-core/application/cost-manager";
import { AiHealthService } from "@/modules/ai-core/application/health-service";
import { AiCoreOrchestrator } from "@/modules/ai-core/application/orchestrator";
import {
  AiServiceError,
  classifyAiError,
} from "@/modules/ai-core/domain/errors";
import {
  AI_AGENTS_CATALOG,
  type ILlmProvider,
  type LlmGenerateRequest,
} from "@/modules/ai-core/domain/types";
import {
  aiAuditRepo,
  aiConfigsRepo,
  aiUsageRepo,
} from "@/modules/ai-core/infrastructure/ai-repositories";
import {
  DEFAULT_GEMINI_MODEL,
  normalizeGeminiModelId,
} from "@/modules/ai-core/infrastructure/provider-manager";

async function seedActors() {
  const adminU = await usersRepo.create({
    email: "admin-audit@church.org",
    full_name: "Quản trị tối cao",
    status: "ACTIVE",
    created_by: "system",
  });
  await rbacRepo.setUserRoles(adminU.id, ["SUPER_ADMIN"], "system");

  const viewerU = await usersRepo.create({
    email: "viewer-audit@church.org",
    full_name: "Người xem",
    status: "ACTIVE",
    created_by: "system",
  });
  await rbacRepo.setUserRoles(viewerU.id, ["VIEWER"], "system");

  return {
    admin: (await loadActorContextByEmail("admin-audit@church.org"))!,
    viewer: (await loadActorContextByEmail("viewer-audit@church.org"))!,
  };
}

function createMockProvider(
  responder?: (req: LlmGenerateRequest) => Promise<string> | string
): ILlmProvider {
  return {
    name: "gemini",
    async generate(req: LlmGenerateRequest) {
      const text = responder
        ? await responder(req)
        : JSON.stringify({ status: "ok", answer: "Dữ liệu hợp lệ" });
      return {
        provider: "gemini",
        model: normalizeGeminiModelId(req.model),
        text,
        inputTokens: 120,
        outputTokens: 45,
        latencyMs: 18,
      };
    },
  };
}

describe("AI Ecosystem Audit, Error Classification & Health Check", () => {
  beforeEach(() => {
    setTableStoreForTests(new MemoryTableStore({ seed: true }));
  });

  it("normalizes invalid/legacy Gemini 4 model IDs to valid Gemini 2.5 models", () => {
    expect(DEFAULT_GEMINI_MODEL).toBe("gemini-2.5-flash");
    expect(normalizeGeminiModelId(undefined)).toBe("gemini-2.5-flash");
    expect(normalizeGeminiModelId("")).toBe("gemini-2.5-flash");
    expect(normalizeGeminiModelId("gemini-4-hydrogen")).toBe("gemini-2.5-flash");
    expect(normalizeGeminiModelId("gemini-4-neon")).toBe("gemini-2.5-flash");
    expect(normalizeGeminiModelId("gemini-4-carbon")).toBe("gemini-2.5-pro");
    expect(normalizeGeminiModelId("gemini-3.8-flash")).toBe("gemini-2.5-flash");
    expect(normalizeGeminiModelId("gemini-2.5-pro")).toBe("gemini-2.5-pro");
    expect(normalizeGeminiModelId("gemini-2.5-flash-lite")).toBe(
      "gemini-2.5-flash-lite"
    );
  });

  it("classifies HTTP 401/403, 404, 429, timeout, quota, and JSON parse errors into structured AiServiceError", () => {
    const authErr = classifyAiError(new Error("API_KEY_INVALID 401 Unauthorized"));
    expect(authErr).toBeInstanceOf(AiServiceError);
    expect(authErr.details.code).toBe("INVALID_API_KEY");

    const modelErr = classifyAiError(
      new Error("404 models/gemini-4-hydrogen is not found")
    );
    expect(modelErr.details.code).toBe("INVALID_MODEL");

    const rateErr = classifyAiError(
      new Error("429 RESOURCE_EXHAUSTED rate limit exceeded")
    );
    expect(rateErr.details.code).toBe("RATE_LIMIT_ERROR");
    expect(rateErr.details.retryable).toBe(true);

    const timeoutErr = classifyAiError(
      new Error("The operation was aborted due to timeout")
    );
    expect(timeoutErr.details.code).toBe("TIMEOUT_ERROR");
    expect(timeoutErr.details.retryable).toBe(true);

    const jsonErr = classifyAiError(new SyntaxError("Unexpected token < in JSON"));
    expect(jsonErr.details.code).toBe("JSON_PARSE_ERROR");

    const quotaErr = classifyAiError(
      new Error("Đã vượt hạn mức chi phí ngày (daily cost limit)")
    );
    expect(quotaErr.details.code).toBe("QUOTA_EXCEEDED");
  });

  it("runs per-agent health checks across all 8 AI agents and reports READY with mock provider", async () => {
    const { admin, viewer } = await seedActors();
    const provider = createMockProvider(
      () => "OK_HEALTH_CHECK"
    );

    expect(AI_AGENTS_CATALOG).toHaveLength(8);

    for (const meta of AI_AGENTS_CATALOG) {
      const res = await AiHealthService.checkSingleAgent(admin, meta.code, {
        providerOverride: provider,
      });
      expect(res.agentCode).toBe(meta.code);
      expect(res.status).toBe("READY");
      expect(res.ok).toBe(true);
      expect(res.model).toBe("gemini-2.5-flash");
      expect(res.inputTokens).toBe(120);
      expect(res.outputTokens).toBe(45);
    }

    // Viewer lacks AI permission -> ERROR with PERMISSION_ERROR
    const denied = await AiHealthService.checkSingleAgent(
      viewer,
      "QUESTION_CREATOR",
      { providerOverride: provider }
    );
    expect(denied.ok).toBe(false);
    expect(denied.status).toBe("ERROR");
    expect(denied.errorCode).toBe("PERMISSION_ERROR");

    // Disabled agent -> DISABLED
    const settings = await aiConfigsRepo.getRuntimeSettings();
    await aiConfigsRepo.upsert(
      "enabled_agents",
      { ...settings.enabledAgents, LEARNING_ASSISTANT: false },
      "agents",
      "Disable learning assistant for test",
      admin.email
    );
    const disabledRes = await AiHealthService.checkSingleAgent(
      admin,
      "LEARNING_ASSISTANT",
      { providerOverride: provider }
    );
    expect(disabledRes.ok).toBe(false);
    expect(disabledRes.status).toBe("DISABLED");
  });

  it("runs full-system health check returning 8/8 READY when healthy and DEGRADED when provider fails", async () => {
    const { admin } = await seedActors();
    const healthyReport = await AiHealthService.checkAllSystem(admin, {
      providerOverride: createMockProvider(() => "OK"),
    });

    expect(healthyReport.overallStatus).toBe("READY");
    expect(healthyReport.totalAgents).toBe(8);
    expect(healthyReport.readyCount).toBe(8);

    const failingProvider = createMockProvider(() => {
      throw new AiServiceError("RATE_LIMIT_ERROR", "429 Too Many Requests", {
        retryable: true,
        httpStatus: 429,
      });
    });
    const degradedReport = await AiHealthService.checkAllSystem(admin, {
      providerOverride: failingProvider,
    });
    expect(degradedReport.readyCount).toBe(0);
    expect(degradedReport.overallStatus).toBe("DEGRADED");
    expect(degradedReport.agents[0]?.errorCode).toBe("RATE_LIMIT_ERROR");
  });

  it("records real token usage, cost estimation, and structured failure audit in AiCoreOrchestrator", async () => {
    const { admin } = await seedActors();

    const okResult = await AiCoreOrchestrator.execute<{ summary: string }>({
      actor: admin,
      agentCode: "ANALYTICS",
      taskType: "AUDIT_SUMMARY",
      taskInstruction: "Trả về JSON tóm tắt.",
      userInput: "Kiểm tra nhật ký sử dụng AI",
      parseOutput: (raw) => JSON.parse(raw) as { summary: string },
      providerOverride: createMockProvider(() =>
        JSON.stringify({ summary: "Hoạt động ổn định" })
      ),
    });

    expect(okResult.output.summary).toBe("Hoạt động ổn định");
    expect(okResult.model).toBe("gemini-2.5-flash");

    const usageLogs = await aiUsageRepo.listAll();
    const matchingUsage = usageLogs.find((u) => u.job_id === okResult.job.id);
    expect(matchingUsage).toBeDefined();
    expect(matchingUsage?.input_tokens).toBe(120);
    expect(matchingUsage?.output_tokens).toBe(45);
    expect(matchingUsage?.estimated_cost_usd).toBe(
      AiCostManager.estimateCostUsd("gemini-2.5-flash", 120, 45)
    );

    // Provider throws 401 -> Orchestrator throws AiServiceError and writes FAILED audit
    await expect(
      AiCoreOrchestrator.execute({
        actor: admin,
        agentCode: "BIBLE_KNOWLEDGE",
        taskType: "BIBLE_LOOKUP",
        taskInstruction: "Tra cứu Kinh Thánh.",
        userInput: "Ga 3,16",
        providerOverride: createMockProvider(() => {
          throw new AiServiceError("INVALID_API_KEY", "401 API Key invalid", {
            httpStatus: 401,
          });
        }),
      })
    ).rejects.toThrowError(/API Key invalid/);

    const audits = await aiAuditRepo.listRecent(10);
    expect(
      audits.some(
        (a) =>
          a.agent_code === "BIBLE_KNOWLEDGE" &&
          a.status === "FAILED" &&
          a.error_message.includes("API Key invalid")
      )
    ).toBe(true);
  });
});

