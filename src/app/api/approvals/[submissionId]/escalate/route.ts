import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { escalateSubmissionToPriest } from "@/modules/notifications/application/escalation-service";

export async function POST(
  req: Request,
  context: { params: Promise<{ submissionId: string }> }
) {
  try {
    const actor = await getCurrentActor();
    const { submissionId } = await context.params;
    const body = await req.json();
    const result = await escalateSubmissionToPriest(actor, submissionId, body);
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

