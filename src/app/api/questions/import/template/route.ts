import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { assertPermission } from "@/lib/rbac/authorization";
import {
  EXCEL_TEMPLATE_FILENAME,
  excelTemplateService,
} from "@/modules/imports/application/excel-template-service";

export async function GET() {
  try {
    const actor = await getCurrentActor();
    assertPermission(actor, "questions", "CREATE");
    const buffer = await excelTemplateService.generateDynamicTemplateBuffer();

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${EXCEL_TEMPLATE_FILENAME}"`,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

