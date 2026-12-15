import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { AiCoreOrchestrator } from "@/modules/ai-core/application/orchestrator";

export async function GET() {
  try {
    const actor = await getCurrentActor();
    const dashboard = await AiCoreOrchestrator.getDashboardData(actor);
    return NextResponse.json({ dashboard });
  } catch (err) {
    return handleApiError(err);
  }
}

