import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import {
  generateExam,
  listExamsForActor,
} from "@/lib/services/exam-generator-service";

export async function GET() {
  try {
    const actor = await getCurrentActor();
    const exams = await listExamsForActor(actor);
    return NextResponse.json({ exams });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await getCurrentActor();
    const body = await req.json();
    const exam = await generateExam(actor, body);
    return NextResponse.json({ exam }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

