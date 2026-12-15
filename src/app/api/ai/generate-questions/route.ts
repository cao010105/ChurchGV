export const maxDuration = 60;

import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { AiQuestionCreatorAgent } from "@/modules/ai-core/agents/question-creator-agent";

const QUESTION_TYPE_ENUM = z.enum([
  "SINGLE_CHOICE",
  "MULTIPLE_CHOICE",
  "TRUE_FALSE",
  "FILL_IN_BLANK",
  "MATCHING",
  "SHORT_ESSAY",
  "LONG_ESSAY",
  "IMAGE_BASED",
  "PASSAGE_SCRIPTURE",
]);

const DIFFICULTY_ENUM = z.enum(["REMEMBER", "UNDERSTAND", "APPLY", "ANALYZE"]);

const generateSchema = z.object({
  mode: z.literal("generate").optional().default("generate"),
  department_id: z.string().optional(),
  class_id: z.string().min(1, "Vui lòng chọn lớp học."),
  subject_id: z.string().min(1, "Vui lòng chọn môn học."),
  lesson_id: z.string().optional(),
  topic_id: z.string().optional(),
  question_type: QUESTION_TYPE_ENUM.default("SINGLE_CHOICE"),
  difficulty_level: DIFFICULTY_ENUM.default("REMEMBER"),
  quantity: z.number().int().min(1).max(10).default(3),
  option_count: z.number().int().min(2).max(6).default(4),
  source_text: z.string().max(8000).optional(),
  additional_instructions: z.string().max(1000).optional(),
  idempotency_key: z.string().max(120).optional(),
});

const saveDraftsSchema = z.object({
  mode: z.literal("save_drafts"),
  department_id: z.string().optional(),
  class_id: z.string().min(1),
  subject_id: z.string().min(1),
  lesson_id: z.string().optional(),
  topic_id: z.string().optional(),
  questions: z
    .array(
      z.object({
        stem_html: z.string().min(3),
        question_type: QUESTION_TYPE_ENUM,
        difficulty_level: DIFFICULTY_ENUM,
        options: z.array(
          z.object({
            option_key: z.string(),
            content_html: z.string(),
            is_correct: z.boolean(),
            distractor_reason: z.string().optional(),
          })
        ),
        answer_key_text: z.string().default(""),
        explanation_html: z.string().default(""),
        scripture_citation: z.string().default(""),
        source_reference: z.string().default(""),
        evidence_warning: z.string().default(""),
        suggested_points: z.number().positive().default(1),
      })
    )
    .min(1, "Vui lòng chọn ít nhất 1 câu hỏi để lưu nháp."),
});

export async function POST(req: Request) {
  try {
    const actor = await getCurrentActor();
    const raw = (await req.json()) as { mode?: string };

    if (raw.mode === "save_drafts") {
      const body = saveDraftsSchema.parse(raw);
      const saved = await AiQuestionCreatorAgent.saveDrafts(actor, body);
      return NextResponse.json({ saved }, { status: 201 });
    }

    const body = generateSchema.parse(raw);
    const result = await AiQuestionCreatorAgent.generate(actor, body);
    return NextResponse.json({ result });
  } catch (err) {
    return handleApiError(err);
  }
}

