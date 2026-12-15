import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import {
  exportExamDocument,
  type ExportDocumentType,
  type ExportFileFormat,
} from "@/lib/services/exam-export-service";

export async function GET(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await getCurrentActor();
    const { id } = await context.params;
    const { searchParams } = new URL(req.url);

    const format = (
      (searchParams.get("format") ?? "docx").toUpperCase() === "PDF"
        ? "PDF"
        : "DOCX"
    ) as ExportFileFormat;
    const exportType = (
      (searchParams.get("type") ?? "EXAM_ONLY").toUpperCase()
    ) as ExportDocumentType;
    const versionId = searchParams.get("versionId") ?? undefined;

    const result = await exportExamDocument(actor, {
      examId: id,
      versionId,
      exportType,
      format,
    });

    return new NextResponse(new Uint8Array(result.buffer), {
      status: 200,
      headers: {
        "Content-Type": result.contentType,
        "Content-Disposition": `attachment; filename="${result.fileName}"`,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

