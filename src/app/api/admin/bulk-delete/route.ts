import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { bulkDeleteService } from "@/modules/admin/application/bulk-delete-service";

export async function GET() {
  try {
    const actor = await getCurrentActor();
    const workspace = await bulkDeleteService.loadWorkspace(actor);
    return NextResponse.json(workspace);
  } catch (err) {
    return handleApiError(err);
  }
}

