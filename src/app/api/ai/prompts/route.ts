import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { AiPromptManager } from "@/modules/ai-core/application/prompt-manager";
import type { AiAgentCode } from "@/modules/ai-core/domain/types";

const AGENT_ENUM = z.enum([
  "QUESTION_CREATOR",
  "QUESTION_REVIEWER",
  "DUPLICATE_CLASSIFIER",
  "BIBLE_KNOWLEDGE",
  "DOCUMENT_READER",
  "EXAM_BUILDER",
  "ANALYTICS",
  "LEARNING_ASSISTANT",
]);

const createPromptSchema = z.object({
  agent_code: AGENT_ENUM,
  name: z.string().min(3, "Tên prompt tối thiểu 3 ký tự.").max(120),
  system_instruction: z.string().min(10, "Chỉ thị hệ thống tối thiểu 10 ký tự."),
  agent_instruction: z.string().min(10, "Chỉ thị trợ lý tối thiểu 10 ký tự."),
  test_notes: z.string().max(500).optional(),
  activate: z.boolean().optional(),
});

const activatePromptSchema = z.object({
  promptId: z.string().min(1),
});

export async function GET() {
  try {
    const actor = await getCurrentActor();
    const prompts = await AiPromptManager.listPrompts(actor);
    return NextResponse.json({ prompts });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const actor = await getCurrentActor();
    const body = createPromptSchema.parse(await req.json());
    const prompt = await AiPromptManager.createPromptVersion(actor, {
      ...body,
      agent_code: body.agent_code as AiAgentCode,
    });
    return NextResponse.json({ prompt }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const actor = await getCurrentActor();
    const body = activatePromptSchema.parse(await req.json());
    const prompt = await AiPromptManager.activatePromptVersion(actor, body.promptId);
    return NextResponse.json({ prompt });
  } catch (err) {
    return handleApiError(err);
  }
}

