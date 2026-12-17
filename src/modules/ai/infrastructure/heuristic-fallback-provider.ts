import {
  AI_DISCLAIMER,
  type AiOutlineAnalysisInput,
  type AiOutlineAnalysisResult,
  type AiQualityReviewInput,
  type AiQualityReviewResult,
  type AiQuestionAssistInput,
  type AiQuestionAssistResult,
  type IAiProvider,
} from "../domain/ai-provider";

const DOCTRINAL_KEYWORDS = [
  "bí tích",
  "ba ngôi",
  "thánh thể",
  "đức mẹ",
  "tội tổ tông",
  "cứu chuộc",
  "phục sinh",
  "giáo hội",
  "kinh thánh",
  "mười điều răn",
  "chúa thánh thần",
];

/**
 * Deterministic rule-based fallback provider when external AI API keys are not configured.
 * Always clearly labeled as RULE_BASED_FALLBACK (never pretends to be an LLM).
 */
export class HeuristicAiFallbackProvider implements IAiProvider {
  readonly name = "RULE_BASED_FALLBACK";

  async assistQuestion(
    input: AiQuestionAssistInput
  ): Promise<AiQuestionAssistResult> {
    const cleaned = input.stem.trim().replace(/\s+/g, " ");
    const needsMark =
      cleaned.length > 0 && !/[?.:]$/.test(cleaned) ? `${cleaned}?` : cleaned;

    const clarityWarnings: string[] = [];
    if (cleaned.length < 15) {
      clarityWarnings.push("Câu hỏi khá ngắn, nên bổ sung rõ ngữ cảnh hoặc dữ kiện.");
    }
    if (/tất cả đều đúng|cả a và b/i.test(cleaned)) {
      clarityWarnings.push(
        "Tránh dùng phương án 'Tất cả đều đúng' khi cần đảo phương án cho nhiều mã đề."
      );
    }

    const suggestedDifficulty =
      /tại sao|giải thích|phân tích|so sánh/i.test(cleaned)
        ? "UNDERSTAND"
        : /áp dụng|trong đời sống|tình huống/i.test(cleaned)
          ? "APPLY"
          : "REMEMBER";

    return {
      provider: this.name,
      improvedStem: needsMark,
      suggestedDifficulty,
      suggestedDistractors: [
        "Gợi ý phương án nhiễu hợp lý cùng chủ đề (kiểm tra lại với Sách Giáo Lý).",
      ],
      clarityWarnings,
      suggestedReferences: ["Sách Giáo Lý Hội Thánh Công Giáo", "Kinh Thánh Tân Ước"],
      disclaimer: AI_DISCLAIMER,
    };
  }

  async reviewQuestion(
    input: AiQualityReviewInput
  ): Promise<AiQualityReviewResult> {
    const norm = input.stem.toLowerCase().trim();
    const possibleDuplicates = (input.existingStems ?? []).filter((s) => {
      const other = s.toLowerCase().trim();
      return other === norm || (norm.length > 12 && other.includes(norm.slice(0, 20)));
    });

    const grammarAndClarityIssues: string[] = [];
    if (input.stem.trim().length < 10) {
      grammarAndClarityIssues.push("Nội dung câu hỏi quá ngắn, có thể thiếu dữ kiện.");
    }
    if (input.options && input.options.some((o) => o.trim().length === 0)) {
      grammarAndClarityIssues.push("Có phương án trả lời bị bỏ trống.");
    }

    const matchedKeywords = DOCTRINAL_KEYWORDS.filter((kw) => norm.includes(kw));
    const theologyReviewFlag =
      ["DOCTRINE", "BIBLE", "THEOLOGY"].includes(input.contentGroup) ||
      matchedKeywords.length > 0;

    return {
      provider: this.name,
      possibleDuplicates: possibleDuplicates.slice(0, 5),
      grammarAndClarityIssues,
      theologyReviewFlag,
      theologyWarning: theologyReviewFlag
        ? `Phát hiện nội dung giáo lý/Kinh Thánh (${matchedKeywords.join(", ") || input.contentGroup}). Bắt buộc có bước phê duyệt của Cha trước khi đưa vào ngân hàng chính thức.`
        : "Không phát hiện từ khóa thần học nhạy cảm; vẫn cần duyệt theo quy trình phê duyệt.",
      ageAppropriatenessNote: input.className
        ? `Cần đối chiếu độ dài và từ ngữ cho phù hợp học viên lớp ${input.className}.`
        : "Nên kiểm tra lại ngôn từ phù hợp với ngành/lớp áp dụng.",
      disclaimer: AI_DISCLAIMER,
    };
  }

  async analyzeOutline(
    input: AiOutlineAnalysisInput
  ): Promise<AiOutlineAnalysisResult> {
    const lines = input.outlineText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l.length > 3);

    const suggestedTopics = lines
      .filter((l) => /^(bài|chương|chủ đề|\d+[.)]|-)/i.test(l))
      .slice(0, 8);

    const fallbackTopics =
      suggestedTopics.length > 0
        ? suggestedTopics
        : lines.slice(0, 5);

    return {
      provider: this.name,
      summary: `Đã phân tích ${lines.length} dòng nội dung đề cương và trích xuất ${fallbackTopics.length} chủ đề trọng tâm.`,
      suggestedTopics: fallbackTopics,
      suggestedMatrixRatios: {
        REMEMBER: 40,
        UNDERSTAND: 30,
        APPLY: 20,
        ANALYZE: 10,
      },
      disclaimer: AI_DISCLAIMER,
    };
  }
}

