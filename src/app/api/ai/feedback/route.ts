import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { assertPermission } from "@/lib/rbac/authorization";
import { AiPermissionGuard } from "@/modules/ai-core/domain/guards";
import { aiFeedbackRepo } from "@/modules/ai-core/infrastructure/ai-repositories";

const createFeedbackSchema = z.object({
  job_id: z.string().min(1),
  agent_code: z.enum([
    "QUESTION_CREATOR",
    "QUESTION_REVIEWER",
    "DUPLICATE_CLASSIFIER",
    "BIBLE_KNOWLEDGE",
    "DOCUMENT_READER",
    "EXAM_BUILDER",
    "ANALYTICS",
    "LEARNING_ASSISTANT",
  ]),
  rating: z.enum([
    "ACCURATE",
    "INACCURATE",
    "MISSING_SOURCE",
    "WRONG_ANSWER",
    "INAPPROPRIATE",
    "NEEDS_IMPROVEMENT",
    "OTHER",
  ]),
  comment: z.string().max(1000).optional().default(""),
});

export async function GET() {
  try {
    const actor = await getCurrentActor();
    AiPermissionGuard.assertCanViewAiAudit(actor);
    const feedback = await aiFeedbackRepo.listRecent(200);
    return NextResponse.json({ feedback });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await getCurrentActor();
    AiPermissionGuard.assertAiCenterEnabled();
    const active = assertPermission(actor, "ai", "VIEW");
    const body = createFeedbackSchema.parse(await req.json());
    const saved = await aiFeedbackRepo.create({
      ...body,
      user_id: active.user.id,
      user_email: active.user.email,
    });
    return NextResponse.json({ feedback: saved }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

