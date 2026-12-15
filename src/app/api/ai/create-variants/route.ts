export const maxDuration = 60;

import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { AiExamBuilderAgent } from "@/modules/ai-core/agents/exam-builder-agent";

const createVariantsSchema = z.object({
  department_id: z.string().optional(),
  class_id: z.string().min(1),
  subject_id: z.string().min(1),
  title: z.string().min(3),
  duration_minutes: z.number().int().min(5).max(180).default(45),
  total_points: z.number().positive().default(10),
  question_count: z.number().int().min(1).max(100).default(10),
  variant_count: z.number().int().min(2).max(4).default(4),
  blueprint_id: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const actor = await getCurrentActor();
    const body = createVariantsSchema.parse(await req.json());
    const result = await AiExamBuilderAgent.buildSmartExam(actor, {
      ...body,
      shuffle_questions: true,
      shuffle_options: true,
    });
    return NextResponse.json({ result }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

