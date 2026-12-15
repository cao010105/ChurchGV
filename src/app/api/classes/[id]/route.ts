import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { updateClass } from "@/lib/services/class-service";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await getCurrentActor();
    const { id } = await context.params;
    const body = await req.json();
    const updated = await updateClass(actor, id, body);
    return NextResponse.json({ class: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

