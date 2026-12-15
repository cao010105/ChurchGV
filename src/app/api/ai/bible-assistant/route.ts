export const maxDuration = 60;

import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { AiBibleKnowledgeAgent } from "@/modules/ai-core/agents/bible-knowledge-agent";

const askSchema = z.object({
  query: z.string().min(3, "Vui lòng nhập câu hỏi cần tra cứu."),
});

export async function POST(req: Request) {
  try {
    const actor = await getCurrentActor();
    const body = askSchema.parse(await req.json());
    const result = await AiBibleKnowledgeAgent.ask(actor, {
      query: body.query,
    });
    return NextResponse.json({ result });
  } catch (err) {
    return handleApiError(err);
  }
}

