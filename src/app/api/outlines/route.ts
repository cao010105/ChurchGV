import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import {
  createRandomStudyOutline,
  listStudyOutlines,
} from "@/lib/services/outline-service";

export async function GET() {
  try {
    const actor = await getCurrentActor();
    const outlines = await listStudyOutlines(actor);
    return NextResponse.json({ outlines });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await getCurrentActor();
    const body = await req.json();
    const outline = await createRandomStudyOutline(actor, body);
    return NextResponse.json({ outline }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

