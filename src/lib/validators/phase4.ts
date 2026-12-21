import { z } from "zod";

export const generateExamSchema = z
  .object({
    title: z.string().min(3, "Tên đề thi tối thiểu 3 ký tự").max(200),
    department_id: z.string().optional().default(""),
    class_id: z.string().min(1, "Vui lòng chọn Lớp học"),
    subject_id: z.string().min(1, "Vui lòng chọn Môn học"),
    school_year_id: z.string().optional().default(""),
    term_id: z.string().optional().default(""),
    blueprint_id: z.string().optional().default(""),
    outline_id: z.string().optional().default(""),
    random_counts: z
      .object({
        mcq: z.coerce.number().int().min(0).max(200).default(10),
        essay: z.coerce.number().int().min(0).max(100).default(3),
        prayer: z.coerce.number().int().min(0).max(50).default(1),
      })
      .optional(),
    selected_lesson_ids: z.array(z.string()).optional().default([]),
    require_lessons: z.boolean().optional().default(false),
    selected_topic_ids: z.array(z.string()).optional().default([]),
    require_topics: z.boolean().optional().default(false),
    question_count: z.coerce.number().int().min(1).max(200).optional(),
    exam_type: z.enum(["QUIZ_15", "MIDTERM", "FINAL", "CUSTOM"]).default("MIDTERM"),
    exam_date: z.string().optional().default(""),
    duration_minutes: z.coerce.number().int().min(5).max(240).default(45),
    total_points: z.coerce.number().positive().max(100).default(10),
    selection_mode: z.enum(["AUTO", "MANUAL", "HYBRID"]).default("AUTO"),
    selected_question_ids: z.array(z.string()).optional().default([]),
    avoid_recent_reuse: z.boolean().optional().default(true),
    variant_count: z.coerce.number().int().min(1).max(10).default(1),
    shuffle_questions: z.boolean().optional().default(true),
    shuffle_options: z.boolean().optional().default(true),
  })
  .superRefine((data, ctx) => {
    const cleanLessons = data.selected_lesson_ids.map((x) => x.trim()).filter(Boolean);
    if (data.require_lessons && cleanLessons.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["selected_lesson_ids"],
        message: "Vui lòng chọn ít nhất một Bài học để tạo đề thi.",
      });
    }
    const cleanTopics = data.selected_topic_ids.map((x) => x.trim()).filter(Boolean);
    if (data.require_topics && cleanTopics.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["selected_topic_ids"],
        message: "Vui lòng chọn ít nhất một Chủ đề thuộc Môn học đã chọn để tạo đề thi.",
      });
    }
  });
