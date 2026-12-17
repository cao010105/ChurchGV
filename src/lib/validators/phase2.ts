import { z } from "zod";

export const questionTypeSchema = z.enum([
  "SINGLE_CHOICE",
  "MULTIPLE_CHOICE",
  "TRUE_FALSE",
  "FILL_IN_BLANK",
  "MATCHING",
  "SHORT_ESSAY",
  "LONG_ESSAY",
  "IMAGE_BASED",
  "PASSAGE_SCRIPTURE",
]);

export const difficultyLevelSchema = z.enum([
  "REMEMBER",
  "UNDERSTAND",
  "APPLY",
  "ANALYZE",
]);

export const questionOptionInputSchema = z.object({
  option_key: z.string().min(1).max(10),
  content_html: z.string().min(1, "Nội dung phương án không được trống"),
  match_target_text: z.string().optional().default(""),
  is_correct: z.boolean().default(false),
  sort_order: z.number().int().min(0).optional(),
  attachment_id: z.string().optional().default(""),
});

export const createQuestionSchema = z
  .object({
    department_id: z.string().optional().default(""),
    class_id: z.string().min(1, "Vui lòng chọn Lớp học"),
    subject_id: z.string().min(1, "Vui lòng chọn Môn học"),
    lesson_id: z.string().optional().default(""),
    lesson_ids: z.array(z.string()).optional().default([]),
    require_lessons: z.boolean().optional().default(false),
    topic_id: z.string().optional().default(""),
    require_topic: z.boolean().optional().default(false),
    question_type: questionTypeSchema,
    difficulty_level: difficultyLevelSchema,
    stem_html: z.string().min(5, "Nội dung câu hỏi tối thiểu 5 ký tự"),
    passage_text: z.string().optional().default(""),
    scripture_citation: z.string().optional().default(""),
    options: z.array(questionOptionInputSchema).optional().default([]),
    answer_key_text: z.string().optional().default(""),
    explanation_html: z.string().optional().default(""),
    rubric_text: z.string().optional().default(""),
    suggested_points: z.coerce.number().positive("Điểm đề xuất phải > 0").max(100).default(1),
    source_reference: z.string().optional().default(""),
    notes: z.string().optional().default(""),
    image_url: z.string().optional().default(""),
    submit_immediately: z.boolean().optional().default(false),
  })
  .superRefine((data, ctx) => {
    const mergedLessons = Array.from(
      new Set([
        ...data.lesson_ids.map((x) => x.trim()).filter(Boolean),
        ...(data.lesson_id.trim() ? [data.lesson_id.trim()] : []),
      ])
    );
    if (data.require_lessons && mergedLessons.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["lesson_ids"],
        message: "Vui lòng chọn ít nhất 1 Bài học thuộc lớp đã chọn.",
      });
    }
    if (data.require_topic && !data.topic_id.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["topic_id"],
        message: "Vui lòng chọn Chủ đề thuộc Môn học đã chọn.",
      });
    }

    const choiceTypes = ["SINGLE_CHOICE", "MULTIPLE_CHOICE", "TRUE_FALSE"];
    if (choiceTypes.includes(data.question_type)) {
      if (data.options.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["options"],
          message: "Câu hỏi trắc nghiệm / Đúng-Sai cần tối thiểu 2 phương án.",
        });
      }
      const correctCount = data.options.filter((o) => o.is_correct).length;
      if (data.question_type === "SINGLE_CHOICE" || data.question_type === "TRUE_FALSE") {
        if (correctCount !== 1) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["options"],
            message: "Loại câu hỏi này phải có đúng 1 đáp án chính xác.",
          });
        }
      } else if (data.question_type === "MULTIPLE_CHOICE" && correctCount < 1) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["options"],
          message: "Trắc nghiệm nhiều đáp án phải có ít nhất 1 đáp án đúng.",
        });
      }
    }

    if (data.question_type === "MATCHING") {
      if (data.options.length < 2 || data.options.some((o) => !o.match_target_text.trim())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["options"],
          message: "Câu hỏi nối cột cần tối thiểu 2 cặp và đủ nội dung cột nối.",
        });
      }
    }

    if (data.question_type === "FILL_IN_BLANK" && !data.answer_key_text.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["answer_key_text"],
        message: "Câu điền vào chỗ trống cần nhập đáp án đúng.",
      });
    }

    if (
      (data.question_type === "SHORT_ESSAY" || data.question_type === "LONG_ESSAY") &&
      !data.answer_key_text.trim() &&
      !data.rubric_text.trim()
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["rubric_text"],
        message: "Câu tự luận cần có đáp án mẫu hoặc thang điểm chấm (rubric).",
      });
    }

    if (data.question_type === "IMAGE_BASED" && !data.image_url.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["image_url"],
        message: "Câu hỏi có hình ảnh cần cung cấp đường dẫn/tệp hình ảnh.",
      });
    }

    if (data.question_type === "PASSAGE_SCRIPTURE" && !data.passage_text.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["passage_text"],
        message: "Câu hỏi đoạn văn/Kinh Thánh cần nhập đoạn trích.",
      });
    }
  });

export const reviewSubmissionSchema = z
  .object({
    action: z.enum(["APPROVE", "REJECT", "REQUEST_REVISION"]),
    reason: z.string().optional().default(""),
  })
  .superRefine((data, ctx) => {
    if (
      (data.action === "REJECT" || data.action === "REQUEST_REVISION") &&
      data.reason.trim().length < 5
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["reason"],
        message: "Khi Từ chối hoặc Yêu cầu chỉnh sửa, bắt buộc nhập lý do (tối thiểu 5 ký tự).",
      });
    }
  });

