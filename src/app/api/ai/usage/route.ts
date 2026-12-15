import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { AiCostManager } from "@/modules/ai-core/application/cost-manager";
import { AiPermissionGuard } from "@/modules/ai-core/domain/guards";

export async function GET() {
  try {
    const actor = await getCurrentActor();
    AiPermissionGuard.assertCanViewAiAudit(actor);
    const usage = await AiCostManager.getUsageSummary();
    return NextResponse.json({ usage });
  } catch (err) {
    return handleApiError(err);
  }
}

