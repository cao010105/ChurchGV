import { curriculumRepo } from "@/lib/db/curriculum-repositories";
import { classesRepo, subjectsRepo } from "@/lib/db/repositories";
import { createQuestion } from "@/lib/services/question-service";
import { departmentClassService } from "@/modules/classes/application/department-class-service";
import { AI_DISCLAIMER } from "@/modules/ai/domain/ai-provider";
import { NotFoundError } from "@/shared/domain/errors";
import type {
  ActorContext,
  DifficultyLevel,
  QuestionType,
} from "@/types/domain";
import { AiCoreOrchestrator } from "../application/orchestrator";
import { AiApprovalGuard } from "../domain/guards";
import type { ILlmProvider } from "../domain/types";

export interface GeneratedQuestionOption {
  option_key: string;
  content_html: string;
  is_correct: boolean;
  distractor_reason?: string;
}

export interface GeneratedQuestionDraft {
  stem_html: string;
  question_type: QuestionType;
  difficulty_level: DifficultyLevel;
  options: GeneratedQuestionOption[];
  answer_key_text: string;
  explanation_html: string;
  scripture_citation: string;
  source_reference: string;
  evidence_warning: string;
  suggested_points: number;
}

export interface GenerateQuestionsInput {
  department_id?: string;
  class_id: string;
  subject_id: string;
  lesson_id?: string;
  topic_id?: string;
  question_type: QuestionType;
  difficulty_level: DifficultyLevel;
  quantity: number;
  option_count?: number;
  source_text?: string;
  additional_instructions?: string;
  idempotency_key?: string;
  providerOverride?: ILlmProvider;
}

export interface GenerateQuestionsOutput {
  jobId: string;
  provider: string;
  model: string;
  departmentName: string;
  className: string;
  subjectName: string;
  topicName: string;
  lessonTitle: string;
  questions: GeneratedQuestionDraft[];
  disclaimer: string;
}

const OPTION_KEYS = ["A", "B", "C", "D", "E", "F"];

function buildFallbackQuestions(params: {
  quantity: number;
  questionType: QuestionType;
  difficultyLevel: DifficultyLevel;
  optionCount: number;
  className: string;
  subjectName: string;
  topicName: string;
  lessonTitle: string;
  sourceText: string;
}): GeneratedQuestionDraft[] {
  const focus =
    params.topicName || params.lessonTitle || params.subjectName || "Giáo lý";
  const hasSource = Boolean(params.sourceText.trim());
  const sourceExcerpt = params.sourceText.trim().slice(0, 120);

  return Array.from({ length: params.quantity }, (_, idx) => {
    const n = idx + 1;
    const stemBase = hasSource
      ? `Dựa trên tài liệu "${focus}", hãy cho biết nội dung trọng tâm nào đúng nhất (câu đề xuất #${n})?`
      : `Trong chương trình ${params.subjectName} (${params.className}) về chủ đề "${focus}", nhận định nào sau đây là chính xác (câu đề xuất #${n})?`;

    let options: GeneratedQuestionOption[] = [];
    let answerKeyText = "";

    if (params.questionType === "TRUE_FALSE") {
      options = [
        {
          option_key: "A",
          content_html: "Đúng",
          is_correct: true,
        },
        {
          option_key: "B",
          content_html: "Sai",
          is_correct: false,
          distractor_reason: "Trái với nội dung trọng tâm của bài học.",
        },
      ];
    } else if (
      params.questionType === "SINGLE_CHOICE" ||
      params.questionType === "MULTIPLE_CHOICE" ||
      params.questionType === "PASSAGE_SCRIPTURE"
    ) {
      const count = Math.min(Math.max(params.optionCount, 2), 6);
      options = OPTION_KEYS.slice(0, count).map((key, i) => ({
        option_key: key,
        content_html:
          i === 0
            ? hasSource
              ? `Nội dung phù hợp với đoạn tài liệu: "${sourceExcerpt}"`
              : `Đáp án chính xác bám sát bài học ${focus}`
            : `Phương án nhiễu ${key} cần giáo lý viên điều chỉnh cho sát lớp ${params.className}`,
        is_correct: i === 0,
        distractor_reason:
          i === 0 ? undefined : "Chưa phù hợp với nội dung chính thức của chủ đề.",
      }));
    } else {
      answerKeyText = hasSource
        ? `Gợi ý đáp án bám sát đoạn tài liệu: ${sourceExcerpt}`
        : `Gợi ý đáp án trọng tâm cho chủ đề "${focus}" (Giáo lý viên rà soát lại trước khi gửi duyệt).`;
    }

    return {
      stem_html: stemBase,
      question_type: params.questionType,
      difficulty_level: params.difficultyLevel,
      options,
      answer_key_text: answerKeyText,
      explanation_html: `Câu hỏi nháp kiểm tra kiến thức chủ đề "${focus}" ở lớp ${params.className}. Giáo lý viên vui lòng kiểm tra lại câu chữ trước khi gửi duyệt QL-01.`,
      scripture_citation: "",
      source_reference: hasSource
        ? "Tài liệu giáo lý do người dùng cung cấp"
        : `Giáo trình ${params.subjectName} – ${params.className}`,
      evidence_warning: hasSource
        ? "Cần đối chiếu lại trích dẫn Kinh Thánh và thẩm duyệt của Cha nếu thuộc nội dung Giáo lý."
        : "Chưa đính kèm tài liệu nguồn cụ thể — cần bổ sung nguồn tham khảo trước khi gửi duyệt.",
      suggested_points: 1,
    };
  });
}

function parseGeneratedQuestions(
  rawText: string,
  fallbackParams: Parameters<typeof buildFallbackQuestions>[0]
): GeneratedQuestionDraft[] {
  try {
    const parsed = JSON.parse(rawText) as {
      questions?: Array<Partial<GeneratedQuestionDraft>>;
    };
    if (!Array.isArray(parsed.questions) || parsed.questions.length === 0) {
      return buildFallbackQuestions(fallbackParams);
    }

    return parsed.questions.slice(0, fallbackParams.quantity).map((q) => {
      const rawOptions = Array.isArray(q.options) ? q.options : [];
      const normalizedOptions: GeneratedQuestionOption[] = rawOptions
        .filter((o) => o && typeof o.content_html === "string" && o.content_html.trim())
        .map((o, idx) => ({
          option_key: o.option_key || OPTION_KEYS[idx] || String(idx + 1),
          content_html: String(o.content_html).trim(),
          is_correct: Boolean(o.is_correct),
          distractor_reason: o.distractor_reason
            ? String(o.distractor_reason)
            : undefined,
        }));

      return {
        stem_html: String(q.stem_html || "").trim() || "Câu hỏi cần bổ sung nội dung",
        question_type: fallbackParams.questionType,
        difficulty_level: fallbackParams.difficultyLevel,
        options: normalizedOptions,
        answer_key_text: String(q.answer_key_text || "").trim(),
        explanation_html:
          String(q.explanation_html || "").trim() ||
          "Giáo lý viên bổ sung giải thích chi tiết trước khi gửi duyệt.",
        scripture_citation: String(q.scripture_citation || "").trim(),
        source_reference:
          String(q.source_reference || "").trim() ||
          `Giáo trình ${fallbackParams.subjectName}`,
        evidence_warning:
          String(q.evidence_warning || "").trim() ||
          "Cần người có thẩm quyền kiểm tra trước khi đưa vào ngân hàng chính thức.",
        suggested_points:
          typeof q.suggested_points === "number" && q.suggested_points > 0
            ? q.suggested_points
            : 1,
      };
    });
  } catch {
    return buildFallbackQuestions(fallbackParams);
  }
}

export class AiQuestionCreatorAgent {
  /**
   * Generates draft questions bound strictly to real Department -> Class -> Subject -> Topic in DB.
   */
  static async generate(
    actor: ActorContext | null,
    input: GenerateQuestionsInput
  ): Promise<GenerateQuestionsOutput> {
    const quantity = Math.min(Math.max(Math.floor(input.quantity || 1), 1), 10);
    const optionCount = Math.min(Math.max(Math.floor(input.option_count || 4), 2), 6);

    const [allClasses, subject, lessons, topics] = await Promise.all([
      classesRepo.list(),
      subjectsRepo.findById(input.subject_id),
      curriculumRepo.listLessons(),
      curriculumRepo.listTopics(),
    ]);

    const cls = allClasses.find((c) => c.id === input.class_id);
    if (!cls) throw new NotFoundError("Không tìm thấy Lớp học đã chọn.");
    if (!subject) throw new NotFoundError("Không tìm thấy Môn học đã chọn.");

    if (actor) {
      await departmentClassService.assertValidDepartmentClass(actor, {
        departmentId: input.department_id,
        classId: input.class_id,
      });
    }

    const dept = allClasses.find((c) => c.id === cls.parent_id);
    const topic = topics.find((t) => t.id === input.topic_id);
    const lesson = lessons.find((l) => l.id === input.lesson_id);

    const fallbackParams = {
      quantity,
      questionType: input.question_type,
      difficultyLevel: input.difficulty_level,
      optionCount,
      className: cls.name,
      subjectName: subject.name,
      topicName: topic?.name ?? "",
      lessonTitle: lesson?.title ?? "",
      sourceText: input.source_text ?? "",
    };

    const taskInstruction = [
      `Hãy tạo đúng ${quantity} câu hỏi thi Giáo lý Công giáo bằng tiếng Việt chuẩn mực.`,
      `Ngành: ${dept?.name ?? "Chung"} | Lớp: ${cls.name} | Môn học: ${subject.name}.`,
      lesson ? `Bài học: ${lesson.title}.` : "",
      topic ? `Chủ đề: ${topic.name}.` : "",
      `Loại câu hỏi: ${input.question_type} | Mức độ khó: ${input.difficulty_level} | Số phương án (nếu trắc nghiệm): ${optionCount}.`,
      `Trả về JSON hợp lệ theo đúng cấu trúc: {"questions":[{"stem_html":"...","options":[{"option_key":"A","content_html":"...","is_correct":true,"distractor_reason":"..."}],"answer_key_text":"...","explanation_html":"...","scripture_citation":"...","source_reference":"...","evidence_warning":"...","suggested_points":1}]}.`,
      `Tuyệt đối không bịa trích dẫn Kinh Thánh nếu không chắc chắn; nếu thiếu căn cứ hãy ghi rõ trong evidence_warning.`,
    ]
      .filter(Boolean)
      .join("\n");

    const userInput = [
      input.additional_instructions
        ? `Yêu cầu bổ sung: ${input.additional_instructions}`
        : `Tạo ${quantity} câu hỏi cho ${cls.name} – ${subject.name}`,
    ].join("\n");

    const execution = await AiCoreOrchestrator.execute<GeneratedQuestionDraft[]>({
      actor,
      agentCode: "QUESTION_CREATOR",
      taskType: "GENERATE_QUESTIONS",
      requiredPermission: "CREATE",
      scope: { classId: cls.id, subjectId: subject.id },
      idempotencyKey: input.idempotency_key,
      taskInstruction,
      retrievedContext: input.source_text,
      userInput,
      sources: [
        subject.name,
        ...(topic ? [topic.name] : []),
        ...(lesson ? [lesson.title] : []),
      ],
      responseMimeType: "application/json",
      temperature: 0.4,
      providerOverride: input.providerOverride,
      parseOutput: (rawText) => parseGeneratedQuestions(rawText, fallbackParams),
    });

    return {
      jobId: execution.job.id,
      provider: execution.provider,
      model: execution.model,
      departmentName: dept?.name ?? "",
      className: cls.name,
      subjectName: subject.name,
      topicName: topic?.name ?? "",
      lessonTitle: lesson?.title ?? "",
      questions: execution.output,
      disclaimer: AI_DISCLAIMER,
    };
  }

  /**
   * Saves selected AI-generated questions into the Question Bank strictly as DRAFT (QL-01).
   */
  static async saveDrafts(
    actor: ActorContext | null,
    input: {
      department_id?: string;
      class_id: string;
      subject_id: string;
      lesson_id?: string;
      topic_id?: string;
      questions: GeneratedQuestionDraft[];
    }
  ) {
    // Hard QL-01 Guard: AI-generated questions MUST ALWAYS enter as DRAFT
    AiApprovalGuard.assertDraftOnlyQuestionWrite("DRAFT");

    const savedIds: string[] = [];
    const savedCodes: string[] = [];

    for (const q of input.questions) {
      const created = await createQuestion(actor, {
        department_id: input.department_id,
        class_id: input.class_id,
        subject_id: input.subject_id,
        lesson_id: input.lesson_id ?? "",
        topic_id: input.topic_id ?? "",
        question_type: q.question_type,
        difficulty_level: q.difficulty_level,
        default_points: q.suggested_points || 1,
        stem_html: q.stem_html,
        scripture_citation: q.scripture_citation || "",
        answer_key_text: q.answer_key_text || "",
        explanation_html: q.explanation_html || "",
        source_reference: q.source_reference || "AI đề xuất (Bản nháp)",
        notes: q.evidence_warning || "Tạo bởi Trợ lý AI – Cần kiểm duyệt QL-01",
        options: q.options.map((o, idx) => ({
          option_key: o.option_key || OPTION_KEYS[idx] || String(idx + 1),
          content_html: o.content_html,
          is_correct: o.is_correct,
        })),
        submit_immediately: false, // STRICTLY DRAFT
      });
      savedIds.push(created.id);
      savedCodes.push(created.code);
    }

    return {
      savedCount: savedIds.length,
      questionIds: savedIds,
      questionCodes: savedCodes,
      status: "DRAFT" as const,
    };
  }
}

