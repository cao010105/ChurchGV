export const maxDuration = 60;

import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { AiAnalyticsAgent } from "@/modules/ai-core/agents/analytics-agent";

const analyzeSchema = z.object({
  scoreSample: z
    .object({
      examTitle: z.string().optional(),
      maxScore: z.number().positive().optional(),
      scores: z.array(z.number().min(0)).max(500),
    })
    .optional(),
});

export async function POST(req: Request) {
  try {
    const actor = await getCurrentActor();
    const raw = await req.json().catch(() => ({}));
    const body = analyzeSchema.parse(raw);
    const report = await AiAnalyticsAgent.analyze(actor, body);
    return NextResponse.json({ report });
  } catch (err) {
    return handleApiError(err);
  }
}

