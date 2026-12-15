import { logAudit } from "@/lib/audit/logger";
import { questionsRepo } from "@/lib/db/question-repositories";
import { assertPermission } from "@/lib/rbac/authorization";
import type { ActorContext } from "@/types/domain";
import type {
  AiOutlineAnalysisInput,
  AiQualityReviewInput,
  AiQuestionAssistInput,
  IAiProvider,
} from "../domain/ai-provider";
import { GeminiAiProvider } from "../infrastructure/gemini-ai-provider";
import { HeuristicAiFallbackProvider } from "../infrastructure/heuristic-fallback-provider";

export function createAiProvider(): IAiProvider {
  const geminiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();
  if (geminiKey) {
    return new GeminiAiProvider(geminiKey);
  }
  return new HeuristicAiFallbackProvider();
}

/**
 * Hard Invariant INV-06: AiAssistantService is strictly READ-ONLY.
 * It NEVER writes to Questions, QuestionApprovals, or Exams, and NEVER bypasses QL-01.
 */
export class AiAssistantService {
  constructor(private readonly provider: IAiProvider = createAiProvider()) {}

  async assistQuestion(
    actor: ActorContext | null,
    input: AiQuestionAssistInput
  ) {
    const active = assertPermission(actor, "questions", "CREATE");
    const result = await this.provider.assistQuestion(input);
    await logAudit({
      userId: active.user.id,
      userEmail: active.user.email,
      action: "AI_ASSIST_QUESTION",
      entityType: "AI",
      entityId: this.provider.name,
    });
    return result;
  }

  async reviewQuestion(
    actor: ActorContext | null,
    input: AiQualityReviewInput
  ) {
    const active = assertPermission(actor, "questions", "VIEW");
    const bank = await questionsRepo.loadBankSnapshot();
    const existingStems = bank.versions.map((v) => v.stem_html);

    const result = await this.provider.reviewQuestion({
      ...input,
      existingStems,
    });

    await logAudit({
      userId: active.user.id,
      userEmail: active.user.email,
      action: "AI_REVIEW_QUESTION",
      entityType: "AI",
      entityId: this.provider.name,
    });
    return result;
  }

  async analyzeOutline(
    actor: ActorContext | null,
    input: AiOutlineAnalysisInput
  ) {
    const active = assertPermission(actor, "blueprints", "VIEW");
    const result = await this.provider.analyzeOutline(input);
    await logAudit({
      userId: active.user.id,
      userEmail: active.user.email,
      action: "AI_ANALYZE_OUTLINE",
      entityType: "AI",
      entityId: this.provider.name,
    });
    return result;
  }
}

