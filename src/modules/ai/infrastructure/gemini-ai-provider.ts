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
import { HeuristicAiFallbackProvider } from "./heuristic-fallback-provider";

/**
 * Server-side Google Gemini API Adapter.
 * Uses GOOGLE_GENERATIVE_AI_API_KEY exclusively on the server (never exposed to browser).
 */
export class GeminiAiProvider implements IAiProvider {
  readonly name = "GEMINI";
  private readonly fallback = new HeuristicAiFallbackProvider();

  constructor(private readonly apiKey: string) {}

  private async callJsonPrompt<T>(prompt: string): Promise<T | null> {
    const models = [
      "gemini-4-hydrogen",
      "gemini-2.5-flash",
      "gemini-2.5-flash-lite",
      "gemini-flash-latest",
    ];
    for (const model of models) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(this.apiKey)}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(12_000),
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { responseMimeType: "application/json" },
        }),
      }).catch(() => null);
      if (!res) continue;
      if (res.status === 404 || res.status === 429 || res.status >= 500) {
        continue;
      }
      if (!res.ok) return null;
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) return null;
      try {
        return JSON.parse(text) as T;
      } catch {
        return null;
      }
    }
    return null;
  }

  async assistQuestion(
    input: AiQuestionAssistInput
  ): Promise<AiQuestionAssistResult> {
    const json = await this.callJsonPrompt<Partial<AiQuestionAssistResult>>(
      `Bạn là trợ lý sư phạm Giáo lý Công giáo (chỉ gợi ý, không tự phê duyệt). Trả về JSON với các khóa: improvedStem (string), suggestedDifficulty ("REMEMBER"|"UNDERSTAND"|"APPLY"|"ANALYZE"), suggestedDistractors (string[]), clarityWarnings (string[]), suggestedReferences (string[]). Câu hỏi: "${input.stem}". Loại: ${input.questionType}.`
    );
    if (!json) return this.fallback.assistQuestion(input);
    return {
      provider: this.name,
      improvedStem: json.improvedStem || input.stem,
      suggestedDifficulty: json.suggestedDifficulty || "REMEMBER",
      suggestedDistractors: json.suggestedDistractors || [],
      clarityWarnings: json.clarityWarnings || [],
      suggestedReferences: json.suggestedReferences || [],
      disclaimer: AI_DISCLAIMER,
    };
  }

  async reviewQuestion(
    input: AiQualityReviewInput
  ): Promise<AiQualityReviewResult> {
    const local = await this.fallback.reviewQuestion(input);
    const json = await this.callJsonPrompt<Partial<AiQualityReviewResult>>(
      `Kiểm tra chất lượng câu hỏi giáo lý sau (CHỈ đưa nhận xét cảnh báo, KHÔNG kết luận chính xác thần học thay Cha). Trả về JSON: grammarAndClarityIssues (string[]), theologyWarning (string), ageAppropriatenessNote (string). Câu hỏi: "${input.stem}". Nhóm: ${input.contentGroup}.`
    );
    if (!json) return local;
    return {
      provider: this.name,
      possibleDuplicates: local.possibleDuplicates,
      grammarAndClarityIssues:
        json.grammarAndClarityIssues ?? local.grammarAndClarityIssues,
      theologyReviewFlag: local.theologyReviewFlag,
      theologyWarning: json.theologyWarning || local.theologyWarning,
      ageAppropriatenessNote:
        json.ageAppropriatenessNote || local.ageAppropriatenessNote,
      disclaimer: AI_DISCLAIMER,
    };
  }

  async analyzeOutline(
    input: AiOutlineAnalysisInput
  ): Promise<AiOutlineAnalysisResult> {
    const json = await this.callJsonPrompt<Partial<AiOutlineAnalysisResult>>(
      `Tóm tắt đề cương ôn tập giáo lý sau và gợi ý chủ đề + tỷ lệ 4 mức độ (tổng 100%). Trả về JSON: summary (string), suggestedTopics (string[]), suggestedMatrixRatios ({REMEMBER, UNDERSTAND, APPLY, ANALYZE}). Nội dung:\n${input.outlineText.slice(0, 4000)}`
    );
    if (!json) return this.fallback.analyzeOutline(input);
    return {
      provider: this.name,
      summary: json.summary || "",
      suggestedTopics: json.suggestedTopics || [],
      suggestedMatrixRatios: json.suggestedMatrixRatios || {
        REMEMBER: 40,
        UNDERSTAND: 30,
        APPLY: 20,
        ANALYZE: 10,
      },
      disclaimer: AI_DISCLAIMER,
    };
  }
}

