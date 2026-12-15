import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import {
  confirmBlueprint,
  validateBlueprintById,
} from "@/lib/services/blueprint-service";

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await getCurrentActor();
    const { id } = await context.params;
    const validation = await validateBlueprintById(actor, id);
    return NextResponse.json({ validation });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await getCurrentActor();
    const { id } = await context.params;
    const result = await confirmBlueprint(actor, id);
    return NextResponse.json(result);
  } catch (err) {
    return handleApiError(err);
  }
}

