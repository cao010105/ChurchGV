import { assertPermission } from "@/lib/rbac/authorization";
import { AI_DISCLAIMER } from "@/modules/ai/domain/ai-provider";
import type { ActorContext } from "@/types/domain";
import { AiCoreOrchestrator } from "../application/orchestrator";
import { AiPermissionGuard, PromptInjectionGuard } from "../domain/guards";
import type { ILlmProvider } from "../domain/types";
import { aiAuditRepo } from "../infrastructure/ai-repositories";
import {
  HybridRagEngine,
  type RetrievedCitation,
} from "../knowledge/rag-engine";

export interface BibleAssistantOutput {
  jobId: string;
  provider: string;
  answer: string;
  insufficientEvidence: boolean;
  requiresPriestVerification: boolean;
  evidenceLevel: "SUFFICIENT" | "INSUFFICIENT";
  citations: RetrievedCitation[];
  warnings: string[];
  disclaimer: string;
}

const SENSITIVE_THEOLOGY_REGEX =
  /(tín điều|bí tích|ba ngôi|đức mẹ|nhập thể|cứu chuộc|thần học|lạc giáo|phép giải tội|hôn phối|truyền chức|mình thánh)/i;

export class AiBibleKnowledgeAgent {
  /**
   * Answers Bible & Church doctrine queries strictly grounded in APPROVED Church Knowledge Base documents.
   * Anti-hallucination rule: Refuses to conclude when no approved citations match within user scope.
   */
  static async ask(
    actor: ActorContext | null,
    input: {
      query: string;
      providerOverride?: ILlmProvider;
    }
  ): Promise<BibleAssistantOutput> {
    AiPermissionGuard.assertAiCenterEnabled();
    const active = assertPermission(actor, "ai", "VIEW");
    PromptInjectionGuard.assertSafeUserInput(input.query);

    const requiresPriestVerification = SENSITIVE_THEOLOGY_REGEX.test(input.query);

    // 1. Permission-filtered, APPROVED-only RAG Retrieval
    const rag = await HybridRagEngine.retrieve(active, input.query, {
      topK: 4,
      minScore: 0.6,
    });

    // 2. Hard Anti-Hallucination Gate: refuse if no approved source in scope
    if (!rag.hasSufficientEvidence) {
      await aiAuditRepo.record({
        user_id: active.user.id,
        user_email: active.user.email,
        agent_code: "BIBLE_KNOWLEDGE",
        action: "BIBLE_ASSISTANT_REFUSED_NO_SOURCE",
        status: "SUCCESS",
        write_action: "Từ chối kết luận do thiếu tài liệu chính thức đã phê duyệt",
      });

      return {
        jobId: "refused_no_source",
        provider: "RAG_GUARD",
        answer:
          "Chưa đủ căn cứ trong Kho Tri thức Hội Thánh đã được phê duyệt (thuộc phạm vi quyền của bạn) để trả lời chính xác câu hỏi này. Để tránh suy đoán hoặc sai lệch giáo lý, Trợ lý AI xin từ chối kết luận. Vui lòng tải lên và phê duyệt tài liệu giáo lý chính thức liên quan, hoặc tham khảo trực tiếp ý kiến của Cha.",
        insufficientEvidence: true,
        requiresPriestVerification,
        evidenceLevel: "INSUFFICIENT",
        citations: [],
        warnings: [
          "Không tìm thấy nguồn tài liệu đã phê duyệt phù hợp với câu hỏi.",
          ...(requiresPriestVerification
            ? ["Nội dung liên quan đến giáo lý/thần học quan trọng — Cha là người có thẩm quyền quyết định cuối cùng."]
            : []),
        ],
        disclaimer: AI_DISCLAIMER,
      };
    }

    // 3. Generate grounded answer using ONLY retrieved approved chunks
    const taskInstruction = [
      "Trả lời câu hỏi Kinh Thánh / Giáo lý CHỈ DỰA TRÊN các đoạn trích nguồn chính thức trong [RETRIEVED CONTEXT].",
      "Bắt buộc trích dẫn rõ [Nguồn 1], [Nguồn 2]... trong câu trả lời.",
      "Phân biệt rõ dữ kiện có trong tài liệu với nhận định sư phạm. TUYỆT ĐỐI KHÔNG tự bịa câu Kinh Thánh ngoài nguồn.",
      requiresPriestVerification
        ? "Đây là nội dung liên quan đến giáo lý/thần học — luôn nhắc rằng Cha là người có thẩm quyền thẩm định cuối cùng."
        : "",
    ]
      .filter(Boolean)
      .join("\n");

    const fallbackAnswer = [
      `Dựa trên ${rag.citations.length} nguồn tài liệu đã được phê duyệt trong Kho Tri thức Hội Thánh:`,
      ...rag.citations.map(
        (c, i) =>
          `• [Nguồn ${i + 1} – ${c.documentTitle}${
            c.scriptureRefs ? `, ${c.scriptureRefs}` : ""
          }]: ${c.excerpt}`
      ),
    ].join("\n\n");

    const execution = await AiCoreOrchestrator.execute<string>({
      actor: active,
      agentCode: "BIBLE_KNOWLEDGE",
      taskType: "BIBLE_ASSISTANT",
      requiredPermission: "VIEW",
      taskInstruction,
      retrievedContext: rag.contextText,
      userInput: input.query,
      sources: rag.citations.map((c) => c.documentTitle),
      responseMimeType: "text/plain",
      temperature: 0.2,
      providerOverride: input.providerOverride,
      parseOutput: (rawText) => {
        if (
          rawText.includes("chế độ dự phòng nội bộ") ||
          !rawText.trim()
        ) {
          return fallbackAnswer;
        }
        return rawText.trim();
      },
    });

    const warnings: string[] = [];
    if (requiresPriestVerification) {
      warnings.push(
        "Nội dung thuộc lĩnh vực giáo lý/thần học quan trọng — Cha là người có thẩm quyền quyết định cuối cùng."
      );
    }

    return {
      jobId: execution.job.id,
      provider: execution.provider,
      answer: execution.output,
      insufficientEvidence: false,
      requiresPriestVerification,
      evidenceLevel: "SUFFICIENT",
      citations: rag.citations,
      warnings,
      disclaimer: AI_DISCLAIMER,
    };
  }
}

