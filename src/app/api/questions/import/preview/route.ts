import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import {
  parseExcelOrCsvBuffer,
  validateImportRows,
  type RawImportRow,
} from "@/lib/services/bulk-import-service";

export async function POST(req: Request) {
  try {
    const actor = await getCurrentActor();
    const contentType = req.headers.get("content-type") ?? "";

    let rawRows: RawImportRow[] = [];
    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file");
      if (!(file instanceof File)) {
        return NextResponse.json(
          { error: "Vui lòng chọn tệp Excel (.xlsx) hoặc CSV (.csv)." },
          { status: 400 }
        );
      }
      if (file.size > 10 * 1024 * 1024) {
        return NextResponse.json(
          { error: "Kích thước tệp vượt quá giới hạn 10MB." },
          { status: 400 }
        );
      }
      const buffer = Buffer.from(await file.arrayBuffer());
      rawRows = await parseExcelOrCsvBuffer(buffer, file.name);
    } else {
      const body = (await req.json()) as { rows?: RawImportRow[] };
      rawRows = body.rows ?? [];
    }

    const validated = await validateImportRows(actor, rawRows);
    return NextResponse.json({
      rows: validated,
      summary: {
        total: validated.length,
        valid: validated.filter((r) => r.valid && !r.isDuplicate).length,
        duplicates: validated.filter((r) => r.isDuplicate).length,
        invalid: validated.filter((r) => !r.valid).length,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

