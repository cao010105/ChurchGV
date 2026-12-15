import { z } from "zod";

export const generateExamSchema = z.object({
  title: z.string().min(3, "Tên đề thi tối thiểu 3 ký tự").max(200),
  department_id: z.string().optional().default(""),
  class_id: z.string().min(1, "Vui lòng chọn Lớp học"),
  subject_id: z.string().min(1, "Vui lòng chọn Môn học"),
  school_year_id: z.string().optional().default(""),
  term_id: z.string().optional().default(""),
  blueprint_id: z.string().optional().default(""),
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
});

