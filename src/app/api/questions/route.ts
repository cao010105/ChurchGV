import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import {
  createQuestion,
  listQuestionsForActor,
} from "@/lib/services/question-service";
import type {
  DifficultyLevel,
  QuestionStatus,
  QuestionType,
} from "@/types/domain";

export async function GET(req: Request) {
  try {
    const actor = await getCurrentActor();
    const { searchParams } = new URL(req.url);
    const lessonIdsParam = searchParams.get("lesson_ids");
    const lessonIds = lessonIdsParam
      ? lessonIdsParam.split(",").map((x) => x.trim()).filter(Boolean)
      : undefined;
    const result = await listQuestionsForActor(actor, {
      search: searchParams.get("search") ?? undefined,
      department_id: searchParams.get("department_id") ?? undefined,
      class_id: searchParams.get("class_id") ?? undefined,
      subject_id: searchParams.get("subject_id") ?? undefined,
      topic_id: searchParams.get("topic_id") ?? undefined,
      lesson_id: searchParams.get("lesson_id") ?? undefined,
      lesson_ids: lessonIds,
      difficulty_level:
        (searchParams.get("difficulty_level") as DifficultyLevel | "") ?? "",
      question_type:
        (searchParams.get("question_type") as QuestionType | "") ?? "",
      status: (searchParams.get("status") as QuestionStatus | "") ?? "",
      created_by_me: searchParams.get("mine") === "true",
      page: Number(searchParams.get("page") ?? "1"),
      page_size: Number(searchParams.get("page_size") ?? "20"),
    });
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await getCurrentActor();
    const body = await req.json();
    const question = await createQuestion(actor, body);
    return NextResponse.json({ question }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

