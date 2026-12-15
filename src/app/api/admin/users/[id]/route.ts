import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { updateUserByAdmin } from "@/lib/services/user-service";

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await getCurrentActor();
    const { id } = await context.params;
    const body = await req.json();
    const user = await updateUserByAdmin(actor, id, body);
    return NextResponse.json({ user });
  } catch (err) {
    return handleApiError(err);
  }
}

