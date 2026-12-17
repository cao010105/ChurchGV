import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import {
  bulkDeleteService,
  type BulkDeleteEntityType,
  type BulkDeleteMode,
} from "@/modules/admin/application/bulk-delete-service";

export async function POST(req: Request) {
  try {
    const actor = await getCurrentActor();
    const body = (await req.json()) as {
      entityType: BulkDeleteEntityType;
      ids: string[];
      mode: BulkDeleteMode;
      confirmPhrase: string;
      hardDeleteConfirmPhrase?: string;
      confirmSuperAdminEmail?: string;
      reason: string;
    };
    const result = await bulkDeleteService.execute(actor, {
      entityType: body.entityType,
      ids: Array.isArray(body.ids) ? body.ids : [],
      mode: body.mode === "HARD" ? "HARD" : "SOFT",
      confirmPhrase: body.confirmPhrase ?? "",
      hardDeleteConfirmPhrase: body.hardDeleteConfirmPhrase,
      confirmSuperAdminEmail: body.confirmSuperAdminEmail,
      reason: body.reason ?? "",
    });
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}

