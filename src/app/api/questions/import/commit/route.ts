import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import {
  commitBulkImportRows,
  type RawImportRow,
} from "@/lib/services/bulk-import-service";

export async function POST(req: Request) {
  try {
    const actor = await getCurrentActor();
    const body = (await req.json()) as {
      rows: RawImportRow[];
      submitToApproval?: boolean;
      skipDuplicates?: boolean;
    };
    const result = await commitBulkImportRows(actor, body.rows ?? [], {
      submitToApproval: Boolean(body.submitToApproval),
      skipDuplicates: body.skipDuplicates ?? true,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

