export const maxDuration = 60;

import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { AiExamBuilderAgent } from "@/modules/ai-core/agents/exam-builder-agent";

const createBlueprintAiSchema = z.object({
  department_id: z.string().optional(),
  class_id: z.string().min(1, "Vui lòng chọn lớp học."),
  subject_id: z.string().min(1, "Vui lòng chọn môn học."),
  title: z.string().optional(),
  exam_type: z
    .enum(["QUIZ_15", "MIDTERM", "FINAL", "CUSTOM"])
    .optional(),
  total_questions: z.number().int().min(1).max(100).default(10),
  total_points: z.number().positive().default(10),
  duration_minutes: z.number().int().min(5).max(180).default(45),
  difficulty_ratios: z
    .object({
      REMEMBER: z.number().min(0).max(100).optional(),
      UNDERSTAND: z.number().min(0).max(100).optional(),
      APPLY: z.number().min(0).max(100).optional(),
      ANALYZE: z.number().min(0).max(100).optional(),
    })
    .optional(),
  save_as_draft: z.boolean().optional().default(false),
});

export async function POST(req: Request) {
  try {
    const actor = await getCurrentActor();
    const body = createBlueprintAiSchema.parse(await req.json());
    const result = await AiExamBuilderAgent.proposeBlueprint(actor, body);
    return NextResponse.json({ result }, { status: body.save_as_draft ? 201 : 200 });
  } catch (err) {
    return handleApiError(err);
  }
}
