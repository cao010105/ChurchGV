import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import {
  createLesson,
  createSchoolYear,
  createTerm,
  createTopic,
  getCurriculumData,
} from "@/lib/services/curriculum-service";

export async function GET() {
  try {
    const actor = await getCurrentActor();
    const data = await getCurriculumData(actor);
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await getCurrentActor();
    const body = (await req.json()) as { entity?: string; data?: unknown };

    switch (body.entity) {
      case "school_year":
        return NextResponse.json(
          { item: await createSchoolYear(actor, body.data) },
          { status: 201 }
        );
      case "term":
        return NextResponse.json(
          { item: await createTerm(actor, body.data) },
          { status: 201 }
        );
      case "lesson":
        return NextResponse.json(
          { item: await createLesson(actor, body.data) },
          { status: 201 }
        );
      case "topic":
        return NextResponse.json(
          { item: await createTopic(actor, body.data) },
          { status: 201 }
        );
      default:
        return NextResponse.json(
          { error: "Loại dữ liệu chương trình học không hợp lệ." },
          { status: 400 }
        );
    }
  } catch (err) {
    return handleApiError(err);
  }
}

