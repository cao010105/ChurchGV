import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { AiCoreOrchestrator } from "@/modules/ai-core/application/orchestrator";
import { AiPermissionGuard } from "@/modules/ai-core/domain/guards";
import { aiConfigsRepo } from "@/modules/ai-core/infrastructure/ai-repositories";

const updateConfigSchema = z.object({
  provider: z.enum(["gemini", "fallback"]).optional(),
  model: z.string().min(2).max(80).optional(),
  dailyCostLimitUsd: z.number().min(0).max(1000).optional(),
  monthlyCostLimitUsd: z.number().min(0).max(10000).optional(),
  dailyRequestsPerUser: z.number().int().min(1).max(5000).optional(),
  enabledAgents: z.record(z.boolean()).optional(),
});

export async function GET() {
  try {
    const actor = await getCurrentActor();
    AiPermissionGuard.assertCanManageAi(actor);
    const settings = await aiConfigsRepo.getRuntimeSettings();
    return NextResponse.json({
      settings,
      providerConfigured: Boolean(process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim()),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const actor = await getCurrentActor();
    const body = updateConfigSchema.parse(await req.json());
    const settings = await AiCoreOrchestrator.updateSettings(actor, body);
    return NextResponse.json({ settings });
  } catch (err) {
    return handleApiError(err);
  }
}

