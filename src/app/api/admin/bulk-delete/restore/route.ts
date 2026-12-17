import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import {
  bulkDeleteService,
  type BulkDeleteEntityType,
} from "@/modules/admin/application/bulk-delete-service";

export async function POST(req: Request) {
  try {
    const actor = await getCurrentActor();
    const body = (await req.json()) as {
      entityType: BulkDeleteEntityType;
      ids: string[];
      reason?: string;
    };
    const result = await bulkDeleteService.restore(actor, {
      entityType: body.entityType,
      ids: Array.isArray(body.ids) ? body.ids : [],
      reason: body.reason,
    });
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}

