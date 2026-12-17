import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { assertPermission } from "@/lib/rbac/authorization";
import type { ValidatedImportRow } from "@/lib/services/bulk-import-service";
import { excelTemplateService } from "@/modules/imports/application/excel-template-service";

export async function POST(req: Request) {
  try {
    const actor = await getCurrentActor();
    assertPermission(actor, "questions", "CREATE");
    const body = (await req.json()) as { rows?: ValidatedImportRow[] };
    const invalidRows = (body.rows ?? []).filter((r) => !r.valid);

    const buffer = await excelTemplateService.generateErrorReportBuffer(
      invalidRows.map((r) => ({
        rowNumber: r.rowNumber,
        ma_nganh: r.raw.department_code ?? "",
        ma_lop: r.raw.class_code ?? "",
        ma_mon_hoc: r.raw.subject_code ?? "",
        ma_bai_hoc: r.raw.lesson_codes ?? "",
        loai_cau_hoi: r.raw.question_type ?? "",
        muc_do: r.raw.difficulty_level ?? "",
        noi_dung_cau_hoi: r.raw.stem_html ?? "",
        dap_an_dung: r.raw.correct_answer ?? "",
        errors: r.errors ?? [],
      }))
    );

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          'attachment; filename="BAO_CAO_LOI_NHAP_CAU_HOI.xlsx"',
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

