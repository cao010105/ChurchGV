import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import {
  createSubject,
  listSubjectsForActor,
} from "@/lib/services/subject-service";

export async function GET() {
  try {
    const actor = await getCurrentActor();
    const subjects = await listSubjectsForActor(actor);
    return NextResponse.json({ subjects });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await getCurrentActor();
    const body = await req.json();
    const created = await createSubject(actor, body);
    return NextResponse.json({ subject: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

