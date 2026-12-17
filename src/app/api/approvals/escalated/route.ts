import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { listEscalatedApprovalsForPriest } from "@/modules/notifications/application/escalation-service";

export async function GET(req: Request) {
  try {
    const actor = await getCurrentActor();
    const { searchParams } = new URL(req.url);
    const statusParam = searchParams.get("status");
    const status =
      statusParam === "OPEN" ||
      statusParam === "RESOLVED" ||
      statusParam === "ALL"
        ? statusParam
        : "OPEN";

    const items = await listEscalatedApprovalsForPriest(actor, {
      departmentId: searchParams.get("departmentId") || undefined,
      classId: searchParams.get("classId") || undefined,
      topicId: searchParams.get("topicId") || undefined,
      escalatorId: searchParams.get("escalatorId") || undefined,
      dateFrom: searchParams.get("dateFrom") || undefined,
      dateTo: searchParams.get("dateTo") || undefined,
      status,
    });

    return NextResponse.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}

