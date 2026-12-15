import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { AiPermissionGuard } from "@/modules/ai-core/domain/guards";
import { aiAuditRepo } from "@/modules/ai-core/infrastructure/ai-repositories";

export async function GET() {
  try {
    const actor = await getCurrentActor();
    AiPermissionGuard.assertCanViewAiAudit(actor);
    const logs = await aiAuditRepo.listRecent(300);
    return NextResponse.json({ logs });
  } catch (err) {
    return handleApiError(err);
  }
}

