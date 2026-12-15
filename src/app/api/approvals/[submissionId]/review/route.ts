import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { reviewSubmission } from "@/lib/services/approval-service";

export async function POST(
  req: Request,
  context: { params: Promise<{ submissionId: string }> }
) {
  try {
    const actor = await getCurrentActor();
    const { submissionId } = await context.params;
    const body = await req.json();
    const result = await reviewSubmission(actor, submissionId, body);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}

