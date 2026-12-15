import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { AiDocumentReaderAgent } from "@/modules/ai-core/agents/document-reader-agent";

const reviewDocSchema = z.object({
  documentId: z.string().min(1),
  action: z.enum(["APPROVE", "REJECT", "ARCHIVE"]),
});

export async function GET() {
  try {
    const actor = await getCurrentActor();
    const documents = await AiDocumentReaderAgent.listDocuments(actor);
    return NextResponse.json({ documents });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const actor = await getCurrentActor();
    const body = reviewDocSchema.parse(await req.json());
    const document = await AiDocumentReaderAgent.reviewDocument(
      actor,
      body.documentId,
      body.action
    );
    return NextResponse.json({ document });
  } catch (err) {
    return handleApiError(err);
  }
}

