import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import {
  createBlueprint,
  listBlueprintsWithDetails,
} from "@/lib/services/blueprint-service";

export async function GET() {
  try {
    const actor = await getCurrentActor();
    const blueprints = await listBlueprintsWithDetails(actor);
    return NextResponse.json({ blueprints });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await getCurrentActor();
    const body = await req.json();
    const blueprint = await createBlueprint(actor, body);
    return NextResponse.json({ blueprint }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

