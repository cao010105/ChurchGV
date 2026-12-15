import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { getApprovalCenterData } from "@/lib/services/approval-service";

export async function GET() {
  try {
    const actor = await getCurrentActor();
    const data = await getApprovalCenterData(actor);
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}

