import { curriculumRepo } from "@/lib/db/curriculum-repositories";
import { questionsRepo } from "@/lib/db/question-repositories";
import { classesRepo, subjectsRepo } from "@/lib/db/repositories";
import { AI_DISCLAIMER } from "@/modules/ai/domain/ai-provider";
import type {
  ActorContext,
  DifficultyLevel,
  QuestionType,
} from "@/types/domain";
import { AiCoreOrchestrator } from "../application/orchestrator";
import type { ILlmProvider } from "../domain/types";

export type DuplicateMatchLevel =
  | "EXACT_DUPLICATE"
  | "HIGH_SIMILARITY"
  | "RELATED_QUESTION"
  | "NO_SIGNIFICANT_MATCH";

export interface DuplicateMatchItem {
  questionId: string;
  questionCode: string;
  stem: string;
  similarityPercent: number;
  level: DuplicateMatchLevel;
  recommendation: string;
}

export interface DuplicateDetectionResult {
  jobId: string;
  overallLevel: DuplicateMatchLevel;
  matches: DuplicateMatchItem[];
  recommendation: string;
  disclaimer: string;
}

export interface ClassificationSuggestion {
  jobId: string;
  provider: string;
  suggestedDepartmentId: string;
  suggestedDepartmentName: string;
  suggestedClassId: string;
  suggestedClassName: string;
  suggestedSubjectId: string;
  suggestedSubjectName: string;
  suggestedTopicId: string;
  suggestedTopicName: string;
  suggestedLessonId: string;
  suggestedLessonTitle: string;
  suggestedQuestionType: QuestionType;
  suggestedDifficulty: DifficultyLevel;
  detectedScriptureRef: string;
  knowledgeObjective: string;
  disclaimer: string;
}

export function normalizeVietnameseText(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function computeTextSimilarity(a: string, b: string): number {
  const na = normalizeVietnameseText(a);
  const nb = normalizeVietnameseText(b);
  if (!na || !nb) return 0;
  if (na === nb) return 1;

  const tokensA = new Set(na.split(" ").filter((t) => t.length > 1));
  const tokensB = new Set(nb.split(" ").filter((t) => t.length > 1));
  if (tokensA.size === 0 || tokensB.size === 0) return 0;

  let intersection = 0;
  for (const t of tokensA) {
    if (tokensB.has(t)) intersection += 1;
  }
  const union = tokensA.size + tokensB.size - intersection;
  return union > 0 ? intersection / union : 0;
}

function classifySimilarity(score: number): DuplicateMatchLevel {
  if (score >= 0.95) return "EXACT_DUPLICATE";
  if (score >= 0.7) return "HIGH_SIMILARITY";
  if (score >= 0.45) return "RELATED_QUESTION";
  return "NO_SIGNIFICANT_MATCH";
}

function detectScriptureReference(text: string): string {
  const match = text.match(
    /\b(Mt|Mc|Lc|Ga|Cv|Rm|1\s*Cr|2\s*Cr|Gl|Ep|Pl|Cl|1\s*Tx|2\s*Tx|Dt|Gc|1\s*Pr|2\s*Pr|1\s*Ga|Kh|St|Xh|Tv|Cn|Is|Gr|Ed|Dn)\s*\d+\s*[,:]\s*\d+(?:-\d+)?/i
  );
  return match ? match[0] : "";
}

export class AiDuplicateClassifierAgent {
  /**
   * Detects exact, high-similarity, and related duplicates across the Question Bank.
   * NEVER auto-deletes questions — only proposes review actions.
   */
  static async detectDuplicates(
    actor: ActorContext | null,
    input: {
      stem_html: string;
      exclude_question_id?: string;
      class_id?: string;
      subject_id?: string;
      providerOverride?: ILlmProvider;
    }
  ): Promise<DuplicateDetectionResult> {
    const execution = await AiCoreOrchestrator.execute<string>({
      actor,
      agentCode: "DUPLICATE_CLASSIFIER",
      taskType: "DETECT_DUPLICATES",
      requiredPermission: "VIEW",
      taskInstruction: "Ghi nhận tác vụ kiểm tra trùng lặp câu hỏi.",
      userInput: input.stem_html,
      providerOverride:
        input.providerOverride ?? {
          name: "HYBRID_SIMILARITY_ENGINE",
          async generate() {
            return {
              provider: "HYBRID_SIMILARITY_ENGINE",
              model: "normalized-token-v1",
              text: "OK",
              inputTokens: Math.ceil(input.stem_html.length / 4),
              outputTokens: 5,
              latencyMs: 2,
            };
          },
        },
    });

    const bank = await questionsRepo.loadBankSnapshot();
    const versionMap = new Map(bank.versions.map((v) => [v.id, v]));

    const matches: DuplicateMatchItem[] = [];

    for (const q of bank.questions) {
      if (q.id === input.exclude_question_id) continue;
      if (q.status === "ARCHIVED") continue;
      if (input.class_id && q.class_id !== input.class_id) continue;
      if (input.subject_id && q.subject_id !== input.subject_id) continue;

      const ver = versionMap.get(q.approved_version_id || q.current_version_id);
      if (!ver) continue;

      const sim = computeTextSimilarity(input.stem_html, ver.stem_html);
      const level = classifySimilarity(sim);
      if (level !== "NO_SIGNIFICANT_MATCH") {
        matches.push({
          questionId: q.id,
          questionCode: q.code,
          stem: ver.stem_html,
          similarityPercent: Math.round(sim * 100),
          level,
          recommendation:
            level === "EXACT_DUPLICATE"
              ? "Trùng hoàn toàn — đề xuất dùng lại câu có sẵn thay vì tạo mới."
              : level === "HIGH_SIMILARITY"
                ? "Rất giống câu đã có — đề xuất diễn đạt khác góc hỏi hoặc gộp."
                : "Cùng chủ đề liên quan — có thể giữ nhưng cần tránh lặp ý trong cùng đề.",
        });
      }
    }

    matches.sort((a, b) => b.similarityPercent - a.similarityPercent);
    const topMatches = matches.slice(0, 10);
    const overallLevel: DuplicateMatchLevel =
      topMatches[0]?.level ?? "NO_SIGNIFICANT_MATCH";

    const recommendation =
      overallLevel === "EXACT_DUPLICATE"
        ? "Phát hiện câu hỏi trùng hoàn toàn trong ngân hàng. Không nên tạo trùng."
        : overallLevel === "HIGH_SIMILARITY"
          ? "Phát hiện câu hỏi có độ tương đồng cao. Vui lòng xem xét chỉnh sửa cách hỏi."
          : overallLevel === "RELATED_QUESTION"
            ? "Có một số câu hỏi liên quan cùng chủ đề, có thể tham khảo để tránh trùng ý."
            : "Không phát hiện câu hỏi trùng lặp đáng kể trong ngân hàng.";

    return {
      jobId: execution.job.id,
      overallLevel,
      matches: topMatches,
      recommendation,
      disclaimer: AI_DISCLAIMER,
    };
  }

  /**
   * Suggests Department, Class, Subject, Topic, Lesson, QuestionType, Difficulty, and Scripture Ref.
   */
  static async classifyQuestion(
    actor: ActorContext | null,
    input: {
      stem_html: string;
      options_text?: string;
      providerOverride?: ILlmProvider;
    }
  ): Promise<ClassificationSuggestion> {
    const [allClasses, subjects, lessons, topics] = await Promise.all([
      classesRepo.list(),
      subjectsRepo.list(),
      curriculumRepo.listLessons(),
      curriculumRepo.listTopics(),
    ]);

    const fullText = `${input.stem_html} ${input.options_text ?? ""}`;
    const norm = normalizeVietnameseText(fullText);

    // Best-effort matching against real DB catalog
    const activeTopics = topics.filter((t) => t.status === "ACTIVE");
    const matchedTopic =
      activeTopics
        .map((t) => ({
          t,
          score: computeTextSimilarity(fullText, `${t.name} ${t.memorize_points} ${t.outline_notes}`),
        }))
        .sort((a, b) => b.score - a.score)[0]?.score > 0.05
        ? activeTopics
            .map((t) => ({
              t,
              score: computeTextSimilarity(
                fullText,
                `${t.name} ${t.memorize_points} ${t.outline_notes}`
              ),
            }))
            .sort((a, b) => b.score - a.score)[0].t
        : activeTopics[0];

    const matchedLesson =
      lessons.find((l) => l.id === matchedTopic?.lesson_id) ?? lessons[0];
    const matchedSubject =
      subjects.find((s) => s.id === matchedTopic?.subject_id) ?? subjects[0];
    const actualClasses = allClasses.filter((c) => c.node_type === "CLASS" && c.status === "ACTIVE");
    const matchedClass =
      actualClasses.find((c) => c.id === matchedLesson?.class_id) ??
      actualClasses[0] ??
      allClasses[0];
    const matchedDept = allClasses.find((c) => c.id === matchedClass?.parent_id);

    // Heuristic question type & difficulty
    let suggestedQuestionType: QuestionType = "SINGLE_CHOICE";
    if (/dung\s*\/\s*sai|dung hay sai/i.test(norm)) {
      suggestedQuestionType = "TRUE_FALSE";
    } else if (/dien vao cho trong|___/.test(fullText)) {
      suggestedQuestionType = "FILL_IN_BLANK";
    } else if (/hay trinh bay|phan tich|suy niem|giai thich tai sao/i.test(norm)) {
      suggestedQuestionType = "SHORT_ESSAY";
    }

    let suggestedDifficulty: DifficultyLevel = "REMEMBER";
    if (/phan tich|so sanh|danh gia|lien he thuc te/i.test(norm)) {
      suggestedDifficulty = "ANALYZE";
    } else if (/ap dung|tinh huong|em se lam gi/i.test(norm)) {
      suggestedDifficulty = "APPLY";
    } else if (/tai sao|y nghia|giai thich/i.test(norm)) {
      suggestedDifficulty = "UNDERSTAND";
    }

    const detectedScriptureRef = detectScriptureReference(fullText);

    const execution = await AiCoreOrchestrator.execute<{
      knowledgeObjective?: string;
      difficulty?: DifficultyLevel;
    }>({
      actor,
      agentCode: "DUPLICATE_CLASSIFIER",
      taskType: "CLASSIFY_QUESTION",
      requiredPermission: "VIEW",
      taskInstruction:
        'Phân tích mục tiêu kiến thức và mức độ nhận thức ("REMEMBER"|"UNDERSTAND"|"APPLY"|"ANALYZE") cho câu hỏi giáo lý. Trả về JSON: {"knowledgeObjective":"...","difficulty":"REMEMBER"}.',
      userInput: fullText,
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

    const validDiffs: DifficultyLevel[] = ["REMEMBER", "UNDERSTAND", "APPLY", "ANALYZE"];
    const finalDifficulty =
      execution.output?.difficulty && validDiffs.includes(execution.output.difficulty)
        ? execution.output.difficulty
        : suggestedDifficulty;

    return {
      jobId: execution.job.id,
      provider: execution.provider,
      suggestedDepartmentId: matchedDept?.id ?? "",
      suggestedDepartmentName: matchedDept?.name ?? "Chưa xác định",
      suggestedClassId: matchedClass?.id ?? "",
      suggestedClassName: matchedClass?.name ?? "Chưa xác định",
      suggestedSubjectId: matchedSubject?.id ?? "",
      suggestedSubjectName: matchedSubject?.name ?? "Chưa xác định",
      suggestedTopicId: matchedTopic?.id ?? "",
      suggestedTopicName: matchedTopic?.name ?? "Chưa xác định",
      suggestedLessonId: matchedLesson?.id ?? "",
      suggestedLessonTitle: matchedLesson?.title ?? "Chưa xác định",
      suggestedQuestionType,
      suggestedDifficulty: finalDifficulty,
      detectedScriptureRef,
      knowledgeObjective:
        execution.output?.knowledgeObjective ||
        `Kiểm tra kiến thức trọng tâm về ${matchedTopic?.name ?? matchedSubject?.name ?? "Giáo lý"}.`,
      disclaimer: AI_DISCLAIMER,
    };
  }
}

