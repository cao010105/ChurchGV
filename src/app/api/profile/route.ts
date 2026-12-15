import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { assertActiveActor } from "@/lib/rbac/authorization";
import { updateOwnProfile } from "@/lib/services/user-service";

export async function GET() {
  try {
    const actor = assertActiveActor(await getCurrentActor());
    return NextResponse.json({
      user: actor.user,
      roles: actor.roles,
      permissions: Array.from(actor.permissions),
      scopes: actor.scopes,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const actor = await getCurrentActor();
    const body = await req.json();
    const updated = await updateOwnProfile(actor, body);
    return NextResponse.json({ user: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

