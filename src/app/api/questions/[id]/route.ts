import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import {
  archiveQuestion,
  editQuestion,
  getQuestionDetailForActor,
} from "@/lib/services/question-service";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await getCurrentActor();
    const { id } = await context.params;
    const question = await getQuestionDetailForActor(actor, id);
    return NextResponse.json({ question });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await getCurrentActor();
    const { id } = await context.params;
    const body = await req.json();
    const question = await editQuestion(actor, id, body);
    return NextResponse.json({ question });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await getCurrentActor();
    const { id } = await context.params;
    const question = await archiveQuestion(actor, id);
    return NextResponse.json({ question });
  } catch (err) {
    return handleApiError(err);
  }
}

