import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import {
  saveExamEditorChanges,
  type UpdateExamVersionInput,
} from "@/lib/services/exam-editor-service";
import {
  deleteExamForActor,
  getExamDetailForActor,
} from "@/lib/services/exam-generator-service";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await getCurrentActor();
    const { id } = await context.params;
    const exam = await getExamDetailForActor(actor, id);
    return NextResponse.json({ exam });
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
    const body = (await req.json()) as UpdateExamVersionInput;
    const result = await saveExamEditorChanges(actor, id, body);
    return NextResponse.json(result);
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
    const result = await deleteExamForActor(actor, id);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}

