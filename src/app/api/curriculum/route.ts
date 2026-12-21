import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import {
  createLesson,
  createSchoolYear,
  createTerm,
  createTopic,
  createYearTermsPair,
  deleteLesson,
  deleteSchoolYear,
  deleteTerm,
  deleteTopic,
  getCurriculumData,
  syncHiepThongLevelToClass,
  updateLesson,
  updateSchoolYear,
  updateTerm,
  updateTopic,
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
      case "term_pair":
        return NextResponse.json(
          { items: await createYearTermsPair(actor, body.data) },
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
      case "sync_hiep_thong":
        return NextResponse.json(
          await syncHiepThongLevelToClass(
            actor,
            body.data as {
              department_id?: string;
              class_id: string;
              subject_id: string;
              level: number;
            }
          ),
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

export async function PATCH(req: Request) {
  try {
    const actor = await getCurrentActor();
    const body = (await req.json()) as {
      entity?: string;
      id?: string;
      data?: unknown;
    };
    if (!body.id) {
      return NextResponse.json(
        { error: "Thiếu mã định danh bản ghi cần cập nhật." },
        { status: 400 }
      );
    }

    switch (body.entity) {
      case "school_year":
        return NextResponse.json({
          item: await updateSchoolYear(actor, body.id, body.data),
        });
      case "term":
        return NextResponse.json({
          item: await updateTerm(actor, body.id, body.data),
        });
      case "lesson":
        return NextResponse.json({
          item: await updateLesson(actor, body.id, body.data),
        });
      case "topic":
        return NextResponse.json({
          item: await updateTopic(actor, body.id, body.data),
        });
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

export async function DELETE(req: Request) {
  try {
    const actor = await getCurrentActor();
    const body = (await req.json()) as { entity?: string; id?: string };
    if (!body.id) {
      return NextResponse.json(
        { error: "Thiếu mã định danh bản ghi cần xóa." },
        { status: 400 }
      );
    }

    switch (body.entity) {
      case "school_year":
        return NextResponse.json(await deleteSchoolYear(actor, body.id));
      case "term":
        return NextResponse.json(await deleteTerm(actor, body.id));
      case "lesson":
        return NextResponse.json(await deleteLesson(actor, body.id));
      case "topic":
        return NextResponse.json(await deleteTopic(actor, body.id));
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

