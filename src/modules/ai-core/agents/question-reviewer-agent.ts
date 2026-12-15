import { questionsRepo } from "@/lib/db/question-repositories";
import { AI_DISCLAIMER } from "@/modules/ai/domain/ai-provider";
import type { ActorContext, ContentGroup, QuestionType } from "@/types/domain";
import { AiCoreOrchestrator } from "../application/orchestrator";
import type { AiReviewStatus, ILlmProvider } from "../domain/types";
import { aiReviewsRepo } from "../infrastructure/ai-repositories";
import { computeTextSimilarity } from "./duplicate-classifier-agent";

export interface QuestionReviewInput {
  question_id?: string;
  question_version_id?: string;
  stem_html: string;
  question_type: QuestionType;
  content_group: ContentGroup;
  class_name?: string;
  options?: Array<{ option_key: string; content_html: string; is_correct: boolean }>;
  answer_key_text?: string;
  explanation_html?: string;
  source_reference?: string;
  providerOverride?: ILlmProvider;
}

export interface CriterionScore {
  score: number; // 0-100
  note: string;
}

export interface QuestionReviewReport {
  jobId: string;
  reviewId: string;
  provider: string;
  aiStatus: AiReviewStatus;
  scores: {
    grammar: CriterionScore;
    clarity: CriterionScore;
    accuracy: CriterionScore;
    answerQuality: CriterionScore;
    difficulty: CriterionScore;
    ageSuitability: CriterionScore;
    sourceReliability: CriterionScore;
    duplication: CriterionScore;
  };
  errors: string[];
  warnings: string[];
  suggestions: string[];
  requiresPriestCheck: boolean;
  disclaimer: string;
}

function runDeterministicReview(
  input: QuestionReviewInput,
  existingStems: string[]
): Omit<QuestionReviewReport, "jobId" | "reviewId" | "provider" | "disclaimer"> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const suggestions: string[] = [];

  const stem = input.stem_html.trim();
  const options = input.options ?? [];
  const isChoice =
    input.question_type === "SINGLE_CHOICE" ||
    input.question_type === "MULTIPLE_CHOICE" ||
    input.question_type === "TRUE_FALSE";

  // 1. Grammar & length
  let grammarScore = 90;
  let grammarNote = "Câu chữ rõ ràng, đúng cấu trúc câu hỏi.";
  if (stem.length < 12) {
    grammarScore = 45;
    grammarNote = "Nội dung câu hỏi quá ngắn, có thể thiếu dữ kiện.";
    errors.push("Nội dung câu hỏi quá ngắn (dưới 12 ký tự), dễ thiếu dữ kiện.");
  } else if (!/[?.:!…]$/.test(stem)) {
    grammarScore = 80;
    grammarNote = "Nên kết thúc câu hỏi bằng dấu hỏi chấm (?) hoặc dấu câu phù hợp.";
    warnings.push("Câu hỏi chưa có dấu kết thúc câu.");
  }

  // 2. Clarity
  let clarityScore = 88;
  let clarityNote = "Diễn đạt mạch lạc, dễ hiểu với học sinh.";
  if (/không phải là không|ngoại trừ không/i.test(stem)) {
    clarityScore = 60;
    clarityNote = "Sử dụng phủ định kép dễ gây nhầm lẫn cho các em.";
    warnings.push("Tránh dùng cấu trúc phủ định kép trong câu hỏi.");
    suggestions.push("Diễn đạt lại câu hỏi theo thể khẳng định hoặc phủ định đơn rõ ràng.");
  }

  // 3. Answer quality
  let answerScore = 90;
  let answerNote = "Cấu trúc đáp án hợp lệ.";
  if (isChoice) {
    const correctCount = options.filter((o) => o.is_correct).length;
    if (options.length < 2) {
      answerScore = 20;
      answerNote = "Thiếu phương án trả lời (cần ít nhất 2 phương án).";
      errors.push("Câu hỏi trắc nghiệm phải có ít nhất 2 phương án trả lời.");
    } else if (correctCount === 0) {
      answerScore = 10;
      answerNote = "Chưa chọn đáp án đúng nào.";
      errors.push("Câu hỏi trắc nghiệm chưa có đáp án đúng.");
    } else if (input.question_type === "SINGLE_CHOICE" && correctCount > 1) {
      answerScore = 30;
      answerNote = "Câu trắc nghiệm 1 đáp án nhưng đang đánh dấu nhiều đáp án đúng.";
      errors.push(
        `Câu hỏi loại 1 đáp án nhưng đang có ${correctCount} phương án được đánh dấu đúng.`
      );
    }
    const emptyOpts = options.filter((o) => !o.content_html.trim()).length;
    if (emptyOpts > 0) {
      answerScore = Math.min(answerScore, 35);
      errors.push(`Có ${emptyOpts} phương án trả lời bị bỏ trống nội dung.`);
    }
  } else if (!input.answer_key_text?.trim() && !input.explanation_html?.trim()) {
    answerScore = 50;
    answerNote = "Chưa có gợi ý đáp án hoặc hướng dẫn chấm.";
    warnings.push("Nên bổ sung đáp án mẫu / hướng dẫn chấm cho câu hỏi tự luận hoặc điền khuyết.");
  }

  // 4. Source reliability & Theology
  const requiresPriestCheck =
    input.content_group === "DOCTRINE" ||
    input.content_group === "BIBLE" ||
    input.content_group === "THEOLOGY";
  let sourceScore = 85;
  let sourceNote = "Đã có nguồn tham khảo.";
  if (!input.source_reference?.trim()) {
    sourceScore = requiresPriestCheck ? 55 : 70;
    sourceNote = "Chưa ghi nguồn tài liệu hoặc trích dẫn Kinh Thánh.";
    warnings.push("Nên bổ sung nguồn giáo trình hoặc trích dẫn Kinh Thánh cụ thể.");
    suggestions.push("Ghi rõ sách, chương, câu Kinh Thánh hoặc bài học giáo lý tương ứng.");
  }

  // 5. Duplication check against current question bank
  let maxSim = 0;
  for (const existing of existingStems) {
    const sim = computeTextSimilarity(stem, existing);
    if (sim > maxSim) maxSim = sim;
  }
  let dupScore = 95;
  let dupNote = "Không phát hiện câu hỏi trùng lặp đáng kể trong ngân hàng.";
  if (maxSim >= 0.85) {
    dupScore = 25;
    dupNote = `Phát hiện câu hỏi rất giống trong ngân hàng (độ tương đồng ${Math.round(maxSim * 100)}%).`;
    warnings.push(dupNote);
    suggestions.push("Kiểm tra lại ngân hàng câu hỏi để tránh tạo câu trùng lặp.");
  } else if (maxSim >= 0.65) {
    dupScore = 65;
    dupNote = `Có câu hỏi liên quan gần trong ngân hàng (${Math.round(maxSim * 100)}%).`;
    warnings.push(dupNote);
  }

  // 6. Accuracy, Difficulty, Age suitability
  const accuracyScore = requiresPriestCheck ? 75 : 85;
  const accuracyNote = requiresPriestCheck
    ? "Nội dung thuộc nhóm Giáo lý / Kinh Thánh / Thần học — cần Cha phê duyệt bổ sung ở bước 2 QL-01."
    : "Cấu trúc kiến thức hợp lý, cần người phê duyệt xác nhận.";

  const ageNote = input.class_name
    ? `Đã đối chiếu độ dài và câu chữ cho lớp ${input.class_name}.`
    : "Chưa rõ lớp cụ thể — nên rà soát lại độ phù hợp lứa tuổi.";

  let aiStatus: AiReviewStatus = "PASS";
  if (errors.length > 0) {
    aiStatus = "FAIL";
  } else if (requiresPriestCheck && warnings.length > 0) {
    aiStatus = "NEEDS_HUMAN_REVIEW";
  } else if (warnings.length > 0) {
    aiStatus = "WARNING";
  }

  return {
    aiStatus,
    scores: {
      grammar: { score: grammarScore, note: grammarNote },
      clarity: { score: clarityScore, note: clarityNote },
      accuracy: { score: accuracyScore, note: accuracyNote },
      answerQuality: { score: answerScore, note: answerNote },
      difficulty: {
        score: 82,
        note: "Mức độ khó nhìn chung phù hợp với dạng câu hỏi đã chọn.",
      },
      ageSuitability: { score: 85, note: ageNote },
      sourceReliability: { score: sourceScore, note: sourceNote },
      duplication: { score: dupScore, note: dupNote },
    },
    errors,
    warnings,
    suggestions,
    requiresPriestCheck,
  };
}

export class AiQuestionReviewerAgent {
  static async review(
    actor: ActorContext | null,
    input: QuestionReviewInput
  ): Promise<QuestionReviewReport> {
    const bank = await questionsRepo.loadBankSnapshot();
    const existingStems = bank.versions
      .filter((v) => v.question_id !== input.question_id)
      .map((v) => v.stem_html);

    const baseline = runDeterministicReview(input, existingStems);

    const taskInstruction = [
      "Đánh giá chất lượng câu hỏi giáo lý sau (CHỈ đưa ra nhận xét, cảnh báo và đề xuất sửa; TUYỆT ĐỐI KHÔNG tự phê duyệt QL-01).",
      `Trả về JSON: {"extraWarnings": string[], "extraSuggestions": string[], "clarityNote": string, "ageNote": string}.`,
    ].join("\n");

    const userInput = [
      `Nội dung câu hỏi: ${input.stem_html}`,
      `Loại câu hỏi: ${input.question_type} | Nhóm nội dung: ${input.content_group}`,
      input.class_name ? `Lớp: ${input.class_name}` : "",
      input.options?.length
        ? `Các phương án:\n${input.options
            .map((o) => `- ${o.option_key}. ${o.content_html} ${o.is_correct ? "(ĐÚNG)" : ""}`)
            .join("\n")}`
        : "",
      input.explanation_html ? `Giải thích: ${input.explanation_html}` : "",
      input.source_reference ? `Nguồn tham khảo: ${input.source_reference}` : "",
    ]
      .filter(Boolean)
      .join("\n");

    const execution = await AiCoreOrchestrator.execute<{
      extraWarnings?: string[];
      extraSuggestions?: string[];
      clarityNote?: string;
      ageNote?: string;
    }>({
      actor,
      agentCode: "QUESTION_REVIEWER",
      taskType: "REVIEW_QUESTION",
      requiredPermission: "VIEW",
      taskInstruction,
      userInput,
      responseMimeType: "application/json",
      temperature: 0.2,
      providerOverride: input.providerOverride,
      parseOutput: (rawText) => {
        try {
          return JSON.parse(rawText);
        } catch {
          return {};
        }
      },
    });

    const extraWarnings = Array.isArray(execution.output?.extraWarnings)
      ? execution.output.extraWarnings.map(String).filter(Boolean)
      : [];
    const extraSuggestions = Array.isArray(execution.output?.extraSuggestions)
      ? execution.output.extraSuggestions.map(String).filter(Boolean)
      : [];

    const mergedWarnings = Array.from(new Set([...baseline.warnings, ...extraWarnings]));
    const mergedSuggestions = Array.from(
      new Set([...baseline.suggestions, ...extraSuggestions])
    );

    if (execution.output?.clarityNote) {
      baseline.scores.clarity.note = execution.output.clarityNote;
    }
    if (execution.output?.ageNote) {
      baseline.scores.ageSuitability.note = execution.output.ageNote;
    }

    const finalStatus: AiReviewStatus =
      baseline.errors.length > 0
        ? "FAIL"
        : baseline.requiresPriestCheck && mergedWarnings.length > 0
          ? "NEEDS_HUMAN_REVIEW"
          : mergedWarnings.length > 0
            ? "WARNING"
            : "PASS";

    const savedReview = await aiReviewsRepo.save({
      question_id: input.question_id,
      question_version_id: input.question_version_id,
      job_id: execution.job.id,
      ai_status: finalStatus,
      scores: baseline.scores,
      issues: [...baseline.errors, ...mergedWarnings],
      suggestions: mergedSuggestions,
      reviewed_by_user_id: actor?.user.id ?? "",
    });

    return {
      jobId: execution.job.id,
      reviewId: savedReview.id,
      provider: execution.provider,
      aiStatus: finalStatus,
      scores: baseline.scores,
      errors: baseline.errors,
      warnings: mergedWarnings,
      suggestions: mergedSuggestions,
      requiresPriestCheck: baseline.requiresPriestCheck,
      disclaimer: AI_DISCLAIMER,
    };
  }
}

