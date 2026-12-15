import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { AiAssistantService } from "@/modules/ai/application/ai-assistant-service";

const aiService = new AiAssistantService();

export async function POST(req: Request) {
  try {
    const actor = await getCurrentActor();
    const body = (await req.json()) as {
      task?: "assist_question" | "review_question" | "analyze_outline";
      payload?: Record<string, unknown>;
    };

    switch (body.task) {
      case "assist_question": {
        const result = await aiService.assistQuestion(actor, {
          stem: String(body.payload?.stem ?? ""),
          questionType: String(body.payload?.questionType ?? "SINGLE_CHOICE"),
          className: String(body.payload?.className ?? ""),
          subjectName: String(body.payload?.subjectName ?? ""),
        });
        return NextResponse.json({ result });
      }
      case "review_question": {
        const result = await aiService.reviewQuestion(actor, {
          stem: String(body.payload?.stem ?? ""),
          contentGroup: String(body.payload?.contentGroup ?? "DOCTRINE"),
          className: String(body.payload?.className ?? ""),
        });
        return NextResponse.json({ result });
      }
      case "analyze_outline": {
        const result = await aiService.analyzeOutline(actor, {
          outlineText: String(body.payload?.outlineText ?? ""),
        });
        return NextResponse.json({ result });
      }
      default:
        return NextResponse.json(
          { error: "Tác vụ AI không hợp lệ." },
          { status: 400 }
        );
    }
  } catch (err) {
    return handleApiError(err);
  }
}

