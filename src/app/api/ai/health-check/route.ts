import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { AiHealthService } from "@/modules/ai-core/application/health-service";
import type { AiAgentCode } from "@/modules/ai-core/domain/types";

const healthCheckSchema = z.object({
  agentCode: z
    .enum([
      "QUESTION_CREATOR",
      "QUESTION_REVIEWER",
      "DUPLICATE_CLASSIFIER",
      "BIBLE_KNOWLEDGE",
      "DOCUMENT_READER",
      "EXAM_BUILDER",
      "ANALYTICS",
      "LEARNING_ASSISTANT",
    ])
    .optional(),
});

export async function POST(req: Request) {
  try {
    const actor = await getCurrentActor();
    const raw = await req.json().catch(() => ({}));
    const { agentCode } = healthCheckSchema.parse(raw);

    if (agentCode) {
      const result = await AiHealthService.checkSingleAgent(
        actor,
        agentCode as AiAgentCode
      );
      return NextResponse.json({ result });
    }

    const report = await AiHealthService.checkAllSystem(actor);
    return NextResponse.json({ report });
  } catch (err) {
    return handleApiError(err);
  }
}

