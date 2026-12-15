import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { ReportService } from "@/modules/reports/application/report-service";

const reportService = new ReportService();

export async function GET(req: Request) {
  try {
    const actor = await getCurrentActor();
    const { searchParams } = new URL(req.url);

    if (searchParams.get("format") === "xlsx") {
      const buffer = await reportService.exportToExcelBuffer(actor);
      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition":
            'attachment; filename="bao-cao-church-exam-system.xlsx"',
        },
      });
    }

    const report = await reportService.generateBundle(actor);
    return NextResponse.json({ report });
  } catch (err) {
    return handleApiError(err);
  }
}

