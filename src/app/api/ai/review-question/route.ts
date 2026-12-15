export const maxDuration = 60;

import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { AiQuestionReviewerAgent } from "@/modules/ai-core/agents/question-reviewer-agent";

const reviewSchema = z.object({
  question_id: z.string().optional(),
  question_version_id: z.string().optional(),
  stem_html: z.string().min(1, "Vui lòng nhập nội dung câu hỏi."),
  question_type: z
    .enum([
      "SINGLE_CHOICE",
      "MULTIPLE_CHOICE",
      "TRUE_FALSE",
      "FILL_IN_BLANK",
      "MATCHING",
      "SHORT_ESSAY",
      "LONG_ESSAY",
      "IMAGE_BASED",
      "PASSAGE_SCRIPTURE",
    ])
    .default("SINGLE_CHOICE"),
  content_group: z
    .enum(["DOCTRINE", "BIBLE", "THEOLOGY", "GENERAL"])
    .default("DOCTRINE"),
  class_name: z.string().optional(),
  options: z
    .array(
      z.object({
        option_key: z.string(),
        content_html: z.string(),
        is_correct: z.boolean(),
      })
    )
    .optional(),
  answer_key_text: z.string().optional(),
  explanation_html: z.string().optional(),
  source_reference: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const actor = await getCurrentActor();
    const body = reviewSchema.parse(await req.json());
    const report = await AiQuestionReviewerAgent.review(actor, body);
    return NextResponse.json({ report });
  } catch (err) {
    return handleApiError(err);
  }
}

