export const maxDuration = 60;

import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { AiDuplicateClassifierAgent } from "@/modules/ai-core/agents/duplicate-classifier-agent";

const classifySchema = z.object({
  stem_html: z.string().min(3, "Vui lòng nhập nội dung câu hỏi cần phân loại."),
  options_text: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const actor = await getCurrentActor();
    const body = classifySchema.parse(await req.json());
    const suggestion = await AiDuplicateClassifierAgent.classifyQuestion(
      actor,
      body
    );
    return NextResponse.json({ suggestion });
  } catch (err) {
    return handleApiError(err);
  }
}

