import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/session";
import { handleApiError } from "@/lib/http";
import { submitQuestionForApproval } from "@/lib/services/approval-service";
import {
  archiveQuestion,
  duplicateQuestion,
  restoreQuestion,
} from "@/lib/services/question-service";

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const actor = await getCurrentActor();
    const { id } = await context.params;
    const body = (await req.json()) as { action?: string };

    switch (body.action) {
      case "submit": {
        const submission = await submitQuestionForApproval(actor, id);
        return NextResponse.json({ submission });
      }
      case "duplicate": {
        const question = await duplicateQuestion(actor, id);
        return NextResponse.json({ question }, { status: 201 });
      }
      case "archive": {
        const question = await archiveQuestion(actor, id);
        return NextResponse.json({ question });
      }
      case "restore": {
        const question = await restoreQuestion(actor, id);
        return NextResponse.json({ question });
      }
      default:
        return NextResponse.json(
          { error: "Hành động không hợp lệ." },
          { status: 400 }
        );
    }
  } catch (err) {
    return handleApiError(err);
  }
}

