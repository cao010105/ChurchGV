export const maxDuration = 60;

import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { AiLearningAssistantAgent } from "@/modules/ai-core/agents/learning-assistant-agent";

const learningSchema = z.object({
  mode: z
    .enum([
      "SUMMARIZE_LESSON",
      "FLASHCARDS",
      "PRACTICE_SET",
      "TEACHING_METHOD",
      "COPILOT_CHAT",
    ])
    .default("SUMMARIZE_LESSON"),
  content: z.string().min(3, "Vui lòng nhập nội dung bài học hoặc câu hỏi."),
  className: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const actor = await getCurrentActor();
    const body = learningSchema.parse(await req.json());
    const result = await AiLearningAssistantAgent.assist(actor, body);
    return NextResponse.json({ result });
  } catch (err) {
    return handleApiError(err);
  }
}

