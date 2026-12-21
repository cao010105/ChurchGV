import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import {
  deleteStudyOutline,
  getStudyOutlineWithQuestions,
} from "@/lib/services/outline-service";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await getCurrentActor();
    const { id } = await context.params;
    const outline = await getStudyOutlineWithQuestions(actor, id);
    return NextResponse.json({ outline });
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
    await deleteStudyOutline(actor, id);
    return NextResponse.json({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}

