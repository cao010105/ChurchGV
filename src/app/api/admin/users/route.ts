import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import {
  createUserByAdmin,
  listUsersWithAccess,
} from "@/lib/services/user-service";

export async function GET() {
  try {
    const actor = await getCurrentActor();
    const users = await listUsersWithAccess(actor);
    return NextResponse.json({ users });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await getCurrentActor();
    const body = await req.json();
    const user = await createUserByAdmin(actor, body);
    return NextResponse.json({ user }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

