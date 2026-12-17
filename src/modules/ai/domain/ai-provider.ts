import type { DifficultyLevel } from "@/types/domain";

export const AI_DISCLAIMER =
  "AI chỉ đóng vai trò hỗ trợ tham khảo. AI không có quyền phê duyệt câu hỏi, không bỏ qua quy trình phê duyệt và không thay thế thẩm quyền kiểm duyệt giáo lý của Cha.";

export interface AiQuestionAssistInput {
  stem: string;
  questionType: string;
  className?: string;
  subjectName?: string;
}

export interface AiQuestionAssistResult {
  provider: string;
  improvedStem: string;
  suggestedDifficulty: DifficultyLevel;
  suggestedDistractors: string[];
  clarityWarnings: string[];
  suggestedReferences: string[];
  disclaimer: string;
}

export interface AiQualityReviewInput {
  stem: string;
  options?: string[];
  explanation?: string;
  contentGroup: string;
  className?: string;
  existingStems?: string[];
}

export interface AiQualityReviewResult {
  provider: string;
  possibleDuplicates: string[];
  grammarAndClarityIssues: string[];
  theologyReviewFlag: boolean;
  theologyWarning: string;
  ageAppropriatenessNote: string;
  disclaimer: string;
}

export interface AiOutlineAnalysisInput {
  outlineText: string;
  targetQuestionCount?: number;
}

export interface AiOutlineAnalysisResult {
  provider: string;
  summary: string;
  suggestedTopics: string[];
  suggestedMatrixRatios: Record<DifficultyLevel, number>;
  disclaimer: string;
}

/**
 * Adapter Pattern (DIP): decouples AI business workflows from Gemini/OpenAI/Local providers.
 */
export interface IAiProvider {
  readonly name: string;
  assistQuestion(input: AiQuestionAssistInput): Promise<AiQuestionAssistResult>;
  reviewQuestion(input: AiQualityReviewInput): Promise<AiQualityReviewResult>;
  analyzeOutline(input: AiOutlineAnalysisInput): Promise<AiOutlineAnalysisResult>;
}

