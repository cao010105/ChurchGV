import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { assertPermission } from "@/lib/rbac/authorization";
import { generateImportTemplateBuffer } from "@/lib/services/bulk-import-service";

export async function GET() {
  try {
    const actor = await getCurrentActor();
    assertPermission(actor, "questions", "CREATE");
    const buffer = await generateImportTemplateBuffer();

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          'attachment; filename="mau-nhap-cau-hoi-church-exam.xlsx"',
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

