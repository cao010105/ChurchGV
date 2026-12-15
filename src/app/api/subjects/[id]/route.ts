import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { updateSubject } from "@/lib/services/subject-service";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await getCurrentActor();
    const { id } = await context.params;
    const body = await req.json();
    const updated = await updateSubject(actor, id, body);
    return NextResponse.json({ subject: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

