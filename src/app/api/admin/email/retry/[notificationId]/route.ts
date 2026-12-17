import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { retryFailedApprovalNotification } from "@/modules/notifications/application/escalation-service";

export async function POST(
  _req: Request,
  context: { params: Promise<{ notificationId: string }> }
) {
  try {
    const actor = await getCurrentActor();
    const { notificationId } = await context.params;
    const record = await retryFailedApprovalNotification(actor, notificationId);
    return NextResponse.json({ record });
  } catch (err) {
    return handleApiError(err);
  }
}

