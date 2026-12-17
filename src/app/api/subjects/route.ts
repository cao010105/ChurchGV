import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { listSubjectsForActor } from "@/lib/services/subject-service";

export async function GET() {
  try {
    const actor = await getCurrentActor();
    const subjects = await listSubjectsForActor(actor);
    return NextResponse.json({ subjects });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST() {
  return NextResponse.json(
    {
      error:
        "Danh mục môn học được cố định bởi hệ thống (chỉ gồm Giáo lý và Kinh Thánh). Không cho phép thêm môn học mới.",
      code: "FIXED_SYSTEM_SUBJECTS",
    },
    { status: 403 }
  );
}
