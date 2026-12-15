import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { auditRepo } from "@/lib/db/repositories";
import { handleApiError } from "@/lib/http";
import { assertPermission } from "@/lib/rbac/authorization";

export async function GET() {
  try {
    const actor = await getCurrentActor();
    assertPermission(actor, "audit", "VIEW_AUDIT");
    const logs = await auditRepo.listRecent(150);
    return NextResponse.json({ logs });
  } catch (err) {
    return handleApiError(err);
  }
}

