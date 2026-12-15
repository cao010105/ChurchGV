export const maxDuration = 60;

import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { AiDuplicateClassifierAgent } from "@/modules/ai-core/agents/duplicate-classifier-agent";

const detectSchema = z.object({
  stem_html: z.string().min(3, "Vui lòng nhập nội dung câu hỏi cần kiểm tra."),
  exclude_question_id: z.string().optional(),
  class_id: z.string().optional(),
  subject_id: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const actor = await getCurrentActor();
    const body = detectSchema.parse(await req.json());
    const result = await AiDuplicateClassifierAgent.detectDuplicates(actor, body);
    return NextResponse.json({ result });
  } catch (err) {
    return handleApiError(err);
  }
}

