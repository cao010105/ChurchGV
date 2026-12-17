import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { getNotificationsForSubmission } from "@/modules/notifications/application/escalation-service";

export async function GET(
  _req: Request,
  context: { params: Promise<{ submissionId: string }> }
) {
  try {
    const actor = await getCurrentActor();
    const { submissionId } = await context.params;
    const data = await getNotificationsForSubmission(actor, submissionId);
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}

