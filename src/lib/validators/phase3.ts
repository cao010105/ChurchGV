import { z } from "zod";
import { contentGroupSchema } from "./phase1";
import { difficultyLevelSchema, questionTypeSchema } from "./phase2";

export const createSchoolYearSchema = z.object({
  code: z.string().min(4).max(20),
  name: z.string().min(3).max(120),
  start_date: z.string().min(8),
  end_date: z.string().min(8),
  is_current: z.boolean().optional().default(false),
});

export const createTermSchema = z.object({
  school_year_id: z.string().min(1, "Vui lòng chọn năm học"),
  name: z.string().min(2).max(100),
  start_date: z.string().min(8),
  end_date: z.string().min(8),
});

export const createTermPairSchema = z.object({
  school_year_id: z.string().min(1, "Vui lòng chọn năm học"),
  term1_name: z.string().min(2).max(100).optional().default("Học kỳ 1"),
  term2_name: z.string().min(2).max(100).optional().default("Học kỳ 2"),
  term1_start_date: z.string().min(8, "Vui lòng chọn ngày bắt đầu Học kỳ 1"),
  term1_end_date: z.string().min(8, "Vui lòng chọn ngày kết thúc Học kỳ 1"),
});

export const createLessonSchema = z.object({
  subject_id: z.string().min(1, "Vui lòng chọn môn học"),
  department_id: z.string().optional().default(""),
  class_id: z.string().min(1, "Vui lòng chọn lớp học"),
  school_year_id: z.string().optional().default(""),
  chapter_name: z.string().max(150).optional().default(""),
  lesson_number: z.coerce.number().int().min(1).max(200),
  title: z.string().min(2, "Tên bài học tối thiểu 2 ký tự").max(200),
  key_points: z.string().max(2000).optional().default(""),
  scripture_refs: z.string().max(500).optional().default(""),
  characters: z.string().max(500).optional().default(""),
  events: z.string().max(500).optional().default(""),
  objectives: z.string().max(1000).optional().default(""),
});

export const createTopicSchema = z.object({
  subject_id: z.string().min(1, "Vui lòng chọn môn học"),
  lesson_id: z.string().optional().default(""),
  code: z
    .string()
    .min(2)
    .max(32)
    .regex(/^[A-Za-z0-9_-]+$/, "Mã chủ đề chỉ gồm chữ không dấu, số, _ hoặc -"),
  name: z.string().min(2, "Tên chủ đề tối thiểu 2 ký tự").max(180),
  description: z.string().max(1000).optional().default(""),
  content_group: contentGroupSchema.default("DOCTRINE"),
  outline_notes: z.string().max(2000).optional().default(""),
  memorize_points: z.string().max(2000).optional().default(""),
});

export const blueprintItemInputSchema = z.object({
  topic_id: z.string().optional().default(""),
  lesson_id: z.string().optional().default(""),
  difficulty_level: difficultyLevelSchema.optional().default("REMEMBER"),
  question_type: z.union([questionTypeSchema, z.literal("ANY")]).default("ANY"),
  question_count: z.coerce.number().int().min(1, "Số câu mỗi dòng >= 1"),
  points_per_question: z.coerce.number().positive("Điểm mỗi câu > 0"),
});

export const createBlueprintSchema = z.object({
  code: z.string().min(2).max(40),
  title: z.string().min(3, "Tên ma trận tối thiểu 3 ký tự").max(200),
  department_id: z.string().optional().default(""),
  class_id: z.string().min(1, "Vui lòng chọn lớp học"),
  subject_id: z.string().min(1, "Vui lòng chọn môn học"),
  school_year_id: z.string().optional().default(""),
  term_id: z.string().optional().default(""),
  exam_type: z.enum(["QUIZ_15", "MIDTERM", "FINAL", "CUSTOM"]).default("MIDTERM"),
  total_points: z.coerce.number().positive("Tổng điểm phải > 0").max(100).default(10),
  duration_minutes: z.coerce.number().int().min(5).max(240).default(45),
  outline_notes: z.string().optional().default(""),
  items: z.array(blueprintItemInputSchema).min(1, "Ma trận cần ít nhất 1 dòng cấu hình"),
});

