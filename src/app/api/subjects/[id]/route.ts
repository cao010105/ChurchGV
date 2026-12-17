import { NextResponse } from "next/server";

export async function PATCH() {
  return NextResponse.json(
    {
      error:
        "Danh mục môn học được cố định bởi hệ thống (chỉ gồm Giáo lý và Kinh Thánh). Không cho phép chỉnh sửa môn học.",
      code: "FIXED_SYSTEM_SUBJECTS",
    },
    { status: 403 }
  );
}

export async function DELETE() {
  return NextResponse.json(
    {
      error:
        "Danh mục môn học được cố định bởi hệ thống (chỉ gồm Giáo lý và Kinh Thánh). Không cho phép xóa môn học.",
      code: "FIXED_SYSTEM_SUBJECTS",
    },
    { status: 403 }
  );
}
