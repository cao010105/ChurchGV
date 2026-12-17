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
    };
    const preview = await bulkDeleteService.preview(actor, {
      entityType: body.entityType,
      ids: Array.isArray(body.ids) ? body.ids : [],
      mode: body.mode === "HARD" ? "HARD" : "SOFT",
    });
    return NextResponse.json(preview);
  } catch (err) {
    return handleApiError(err);
  }
}

