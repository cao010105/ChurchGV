import { BusinessRuleError } from "@/shared/domain/errors";
import type { AiAgentCode, AiRuntimeSettings, AiUsageLogRecord } from "../domain/types";
import { aiUsageRepo } from "../infrastructure/ai-repositories";

// Pricing per 1,000,000 tokens (USD) based on Gemini published rates
const MODEL_PRICING_PER_1M: Record<string, { input: number; output: number }> = {
  "gemini-4-hydrogen": { input: 0.15, output: 0.6 },
  "gemini-4-neon": { input: 0.15, output: 0.6 },
  "gemini-4-carbon": { input: 1.25, output: 5.0 },
  "gemini-2.5-flash": { input: 0.15, output: 0.6 },
  "gemini-2.5-flash-lite": { input: 0.075, output: 0.3 },
  "gemini-2.5-pro": { input: 1.25, output: 5.0 },
  "gemini-2.0-flash": { input: 0.1, output: 0.4 },
  "gemini-2.0-flash-lite": { input: 0.075, output: 0.3 },
  "gemini-1.5-flash": { input: 0.075, output: 0.3 },
  "gemini-1.5-pro": { input: 1.25, output: 5.0 },
  "gemini-flash-latest": { input: 0.15, output: 0.6 },
  "heuristic-local-v1": { input: 0, output: 0 },
};

function vietnamDatePrefix(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

export interface AiUsageSummary {
  totalRequests: number;
  todayRequests: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  todayCostUsd: number;
  monthCostUsd: number;
  totalCostUsd: number;
  byAgent: Record<string, { requests: number; tokens: number; costUsd: number }>;
  recentLogs: AiUsageLogRecord[];
}

export class AiCostManager {
  static estimateCostUsd(
    model: string,
    inputTokens: number,
    outputTokens: number
  ): number {
    const rate = MODEL_PRICING_PER_1M[model] ?? { input: 0.1, output: 0.4 };
    const cost =
      (inputTokens / 1_000_000) * rate.input +
      (outputTokens / 1_000_000) * rate.output;
    return Number(cost.toFixed(6));
  }

  static async assertWithinQuota(
    userId: string,
    settings: AiRuntimeSettings
  ): Promise<void> {
    const allLogs = await aiUsageRepo.listAll();
    const todayPrefix = vietnamDatePrefix();
    const monthPrefix = todayPrefix.slice(0, 7);

    let todayCost = 0;
    let monthCost = 0;
    let userTodayRequests = 0;

    for (const log of allLogs) {
      const logDay = log.created_at.slice(0, 10);
      const logMonth = log.created_at.slice(0, 7);
      if (logMonth === monthPrefix) {
        monthCost += log.estimated_cost_usd;
      }
      if (logDay === todayPrefix) {
        todayCost += log.estimated_cost_usd;
        if (log.user_id === userId) {
          userTodayRequests += 1;
        }
      }
    }

    if (settings.dailyCostLimitUsd > 0 && todayCost >= settings.dailyCostLimitUsd) {
      throw new BusinessRuleError(
        `Hệ thống đã đạt hạn mức chi phí AI trong ngày (${settings.dailyCostLimitUsd} USD). Vui lòng liên hệ Quản trị viên.`,
        "AI_DAILY_COST_LIMIT_EXCEEDED"
      );
    }

    if (settings.monthlyCostLimitUsd > 0 && monthCost >= settings.monthlyCostLimitUsd) {
      throw new BusinessRuleError(
        `Hệ thống đã đạt hạn mức chi phí AI trong tháng (${settings.monthlyCostLimitUsd} USD). Vui lòng liên hệ Quản trị viên.`,
        "AI_MONTHLY_COST_LIMIT_EXCEEDED"
      );
    }

    if (
      settings.dailyRequestsPerUser > 0 &&
      userTodayRequests >= settings.dailyRequestsPerUser
    ) {
      throw new BusinessRuleError(
        `Bạn đã đạt giới hạn ${settings.dailyRequestsPerUser} lượt sử dụng AI trong ngày hôm nay.`,
        "AI_USER_DAILY_QUOTA_EXCEEDED"
      );
    }
  }

  static async getUsageSummary(): Promise<AiUsageSummary> {
    const allLogs = await aiUsageRepo.listAll();
    const todayPrefix = vietnamDatePrefix();
    const monthPrefix = todayPrefix.slice(0, 7);

    let todayRequests = 0;
    let totalInputTokens = 0;
    let totalOutputTokens = 0;
    let todayCostUsd = 0;
    let monthCostUsd = 0;
    let totalCostUsd = 0;
    const byAgent: Record<string, { requests: number; tokens: number; costUsd: number }> = {};

    for (const log of allLogs) {
      const tokens = log.input_tokens + log.output_tokens;
      totalInputTokens += log.input_tokens;
      totalOutputTokens += log.output_tokens;
      totalCostUsd += log.estimated_cost_usd;

      if (log.created_at.startsWith(todayPrefix)) {
        todayRequests += 1;
        todayCostUsd += log.estimated_cost_usd;
      }
      if (log.created_at.startsWith(monthPrefix)) {
        monthCostUsd += log.estimated_cost_usd;
      }

      const agg = byAgent[log.agent_code] ?? { requests: 0, tokens: 0, costUsd: 0 };
      agg.requests += 1;
      agg.tokens += tokens;
      agg.costUsd = Number((agg.costUsd + log.estimated_cost_usd).toFixed(6));
      byAgent[log.agent_code] = agg;
    }

    return {
      totalRequests: allLogs.length,
      todayRequests,
      totalInputTokens,
      totalOutputTokens,
      todayCostUsd: Number(todayCostUsd.toFixed(6)),
      monthCostUsd: Number(monthCostUsd.toFixed(6)),
      totalCostUsd: Number(totalCostUsd.toFixed(6)),
      byAgent,
      recentLogs: allLogs.slice(0, 100),
    };
  }

  static async recordUsage(input: {
    jobId: string;
    userId: string;
    userEmail: string;
    agentCode: AiAgentCode;
    provider: string;
    model: string;
    inputTokens: number;
    outputTokens: number;
    latencyMs: number;
  }) {
    const estimatedCostUsd = this.estimateCostUsd(
      input.model,
      input.inputTokens,
      input.outputTokens
    );
    return aiUsageRepo.record({
      job_id: input.jobId,
      user_id: input.userId,
      user_email: input.userEmail,
      agent_code: input.agentCode,
      provider: input.provider,
      model: input.model,
      input_tokens: input.inputTokens,
      output_tokens: input.outputTokens,
      estimated_cost_usd: estimatedCostUsd,
      latency_ms: input.latencyMs,
    });
  }
}

