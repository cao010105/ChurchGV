import { APP_DEFAULTS } from "@/shared/constants/app-constants";
import { safeJsonParse } from "@/lib/utils";
import type { ExamRecord, ExamVersionRecord } from "@/types/domain";

export interface ExamHeaderConfig {
  diocese_name: string;
  church_name: string;
  exam_date_label: string;
  exam_title: string;
  class_name: string;
  subject_name: string;
  duration_minutes: number;
  exam_date: string;
  exam_code: string;
  instructions: string;
  show_student_box: boolean;
  stem_font_size?: number;
  option_font_size?: number;
  stem_bold?: boolean;
  stem_italic?: boolean;
  stem_underline?: boolean;
  option_bold?: boolean;
  option_italic?: boolean;
  option_underline?: boolean;
}

function formatSundayDateLabel(examDate?: string): string {
  if (!examDate) return "Chúa Nhật, .... /..... /2026";
  const parts = examDate.split("-");
  if (parts.length === 3) {
    const [yyyy, mm, dd] = parts;
    return `Chúa Nhật, ${dd} / ${mm} / ${yyyy}`;
  }
  return `Chúa Nhật, ${examDate}`;
}

/**
 * Single source of truth for resolving ExamHeaderConfig with Church defaults.
 */
export function resolveExamHeaderConfig(
  exam: Pick<ExamRecord, "title" | "duration_minutes" | "exam_date"> & {
    class_name: string;
    subject_name: string;
  },
  version: Pick<ExamVersionRecord, "exam_code" | "header_config_json">
): ExamHeaderConfig {
  const parsed = safeJsonParse<Partial<ExamHeaderConfig>>(
    version.header_config_json,
    {}
  );
  return {
    diocese_name: parsed.diocese_name || "Tổng Giáo Phận Sài Gòn",
    church_name:
      parsed.church_name && parsed.church_name !== APP_DEFAULTS.CHURCH_NAME
        ? parsed.church_name
        : "Giáo Xứ Gò Vấp",
    exam_date_label:
      parsed.exam_date_label || formatSundayDateLabel(parsed.exam_date || exam.exam_date),
    exam_title: parsed.exam_title || exam.title,
    class_name: parsed.class_name || exam.class_name,
    subject_name: parsed.subject_name || exam.subject_name,
    duration_minutes: parsed.duration_minutes || exam.duration_minutes,
    exam_date: parsed.exam_date || exam.exam_date,
    exam_code: version.exam_code,
    instructions: parsed.instructions ?? "",
    show_student_box: parsed.show_student_box ?? true,
    stem_font_size: parsed.stem_font_size ?? 13,
    option_font_size: parsed.option_font_size ?? 12,
    stem_bold: parsed.stem_bold ?? true,
    stem_italic: parsed.stem_italic ?? false,
    stem_underline: parsed.stem_underline ?? false,
    option_bold: parsed.option_bold ?? false,
    option_italic: parsed.option_italic ?? false,
    option_underline: parsed.option_underline ?? false,
  };
}
