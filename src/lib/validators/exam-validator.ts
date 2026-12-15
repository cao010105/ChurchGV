import { safeJsonParse } from "@/lib/utils";
import type {
  ExamBlueprintItemRecord,
  ExamQuestionRecord,
  ExamRecord,
  ExamVersionRecord,
  FrozenQuestionSnapshot,
} from "@/types/domain";

export interface ExamValidationIssue {
  category: "CONTENT" | "FORMAT";
  severity: "ERROR" | "WARNING";
  code: string;
  questionOrder?: number;
  message: string;
}

export interface ExamValidationReport {
  valid: boolean;
  errorCount: number;
  warningCount: number;
  calculatedPoints: number;
  targetPoints: number;
  issues: ExamValidationIssue[];
}

export interface ExamFormatConfig {
  paper_size: "A4";
  margin_top_mm: number;
  margin_bottom_mm: number;
  margin_left_mm: number;
  margin_right_mm: number;
  font_family: string;
  font_size_pt: number;
  line_spacing: number;
}

export const DEFAULT_FORMAT_CONFIG: ExamFormatConfig = {
  paper_size: "A4",
  margin_top_mm: 18,
  margin_bottom_mm: 18,
  margin_left_mm: 20,
  margin_right_mm: 18,
  font_family: "Times New Roman",
  font_size_pt: 12,
  line_spacing: 1.35,
};

/**
 * Exam Validator (Part X.2 & X.3):
 * Runs 12 content rules + A4 formatting checks on a frozen ExamVersion.
 */
export function validateExamVersion(
  exam: ExamRecord,
  version: ExamVersionRecord,
  questions: Array<ExamQuestionRecord & { snapshot: FrozenQuestionSnapshot }>,
  format: ExamFormatConfig = DEFAULT_FORMAT_CONFIG
): ExamValidationReport {
  const issues: ExamValidationIssue[] = [];

  if (questions.length === 0) {
    issues.push({
      category: "CONTENT",
      severity: "ERROR",
      code: "EMPTY_EXAM",
      message: "Đề thi chưa có câu hỏi nào.",
    });
  }

  const seenSourceIds = new Set<string>();
  const seenStems = new Set<string>();
  let totalPoints = 0;

  for (let idx = 0; idx < questions.length; idx++) {
    const eq = questions[idx];
    const snap = eq.snapshot;
    const qNum = eq.order_index;

    // 1. Order numbering continuity (Format check)
    if (eq.order_index !== idx + 1) {
      issues.push({
        category: "FORMAT",
        severity: "WARNING",
        code: "NON_SEQUENTIAL_NUMBERING",
        questionOrder: qNum,
        message: `Số thứ tự câu ${eq.order_index} không liên tục (kỳ vọng câu ${idx + 1}).`,
      });
    }

    // 2. Valid approved source version ID
    if (!eq.source_question_version_id) {
      issues.push({
        category: "CONTENT",
        severity: "ERROR",
        code: "MISSING_APPROVED_VERSION",
        questionOrder: qNum,
        message: `Câu ${qNum} không có mã phiên bản đã phê duyệt hợp lệ.`,
      });
    }

    // 3. Empty or truncated stem
    const stem = (snap.stem_html ?? "").trim();
    if (!stem) {
      issues.push({
        category: "CONTENT",
        severity: "ERROR",
        code: "EMPTY_STEM",
        questionOrder: qNum,
        message: `Câu ${qNum} bị trống nội dung.`,
      });
    } else if (stem.length < 5 || stem.endsWith("...")) {
      issues.push({
        category: "CONTENT",
        severity: "WARNING",
        code: "TRUNCATED_CONTENT",
        questionOrder: qNum,
        message: `Câu ${qNum} có dấu hiệu nội dung quá ngắn hoặc bị cắt cụt.`,
      });
    }

    // 4. Duplicate question detection
    const normStem = stem.toLowerCase().replace(/\s+/g, " ");
    if (
      (eq.source_question_id && seenSourceIds.has(eq.source_question_id)) ||
      (normStem && seenStems.has(normStem))
    ) {
      issues.push({
        category: "CONTENT",
        severity: "ERROR",
        code: "DUPLICATE_QUESTION",
        questionOrder: qNum,
        message: `Câu ${qNum} bị trùng lặp với một câu hỏi khác trong cùng mã đề.`,
      });
    }
    if (eq.source_question_id) seenSourceIds.add(eq.source_question_id);
    if (normStem) seenStems.add(normStem);

    // 5. Points validity
    if (!eq.points || eq.points <= 0) {
      issues.push({
        category: "CONTENT",
        severity: "ERROR",
        code: "INVALID_POINTS",
        questionOrder: qNum,
        message: `Câu ${qNum} có điểm không hợp lệ (${eq.points}).`,
      });
    } else {
      totalPoints += eq.points;
    }

    // 6. Options & Answer checks by type
    const isChoice =
      snap.question_type === "SINGLE_CHOICE" ||
      snap.question_type === "MULTIPLE_CHOICE" ||
      snap.question_type === "TRUE_FALSE";

    if (isChoice) {
      if (snap.options.length < 2) {
        issues.push({
          category: "CONTENT",
          severity: "ERROR",
          code: "MISSING_OPTIONS",
          questionOrder: qNum,
          message: `Câu ${qNum} thiếu phương án trả lời (cần ít nhất 2 phương án).`,
        });
      }
      if (snap.correct_keys.length === 0) {
        issues.push({
          category: "CONTENT",
          severity: "ERROR",
          code: "MISSING_ANSWER",
          questionOrder: qNum,
          message: `Câu ${qNum} chưa có đáp án đúng.`,
        });
      }
      if (
        (snap.question_type === "SINGLE_CHOICE" ||
          snap.question_type === "TRUE_FALSE") &&
        snap.correct_keys.length > 1
      ) {
        issues.push({
          category: "CONTENT",
          severity: "ERROR",
          code: "MULTIPLE_ANSWERS_INVALID",
          questionOrder: qNum,
          message: `Câu ${qNum} là loại 1 đáp án nhưng đang có ${snap.correct_keys.length} đáp án đúng.`,
        });
      }
    }

    if (snap.question_type === "MATCHING" && snap.options.length < 2) {
      issues.push({
        category: "CONTENT",
        severity: "ERROR",
        code: "MISSING_MATCHING_PAIRS",
        questionOrder: qNum,
        message: `Câu nối cột ${qNum} cần ít nhất 2 cặp nối.`,
      });
    }

    if (snap.question_type === "FILL_IN_BLANK" && !snap.answer_key_text.trim()) {
      issues.push({
        category: "CONTENT",
        severity: "ERROR",
        code: "MISSING_ANSWER",
        questionOrder: qNum,
        message: `Câu điền khuyết ${qNum} thiếu đáp án chính xác.`,
      });
    }

    if (
      (snap.question_type === "SHORT_ESSAY" ||
        snap.question_type === "LONG_ESSAY") &&
      !snap.rubric_text.trim() &&
      !snap.answer_key_text.trim()
    ) {
      issues.push({
        category: "CONTENT",
        severity: "ERROR",
        code: "MISSING_ESSAY_RUBRIC",
        questionOrder: qNum,
        message: `Câu tự luận ${qNum} thiếu thang điểm chấm hoặc đáp án mẫu.`,
      });
    }

    if (snap.question_type === "IMAGE_BASED" && snap.attachment_ids.length === 0) {
      issues.push({
        category: "CONTENT",
        severity: "ERROR",
        code: "BROKEN_OR_MISSING_IMAGE",
        questionOrder: qNum,
        message: `Câu hỏi hình ảnh ${qNum} bị thiếu hoặc lỗi đường dẫn hình ảnh.`,
      });
    }

    // Format check: very long question risk of page split
    const totalCharLength =
      stem.length +
      (snap.passage_text?.length ?? 0) +
      snap.options.reduce((s, o) => s + o.content_html.length, 0);
    if (totalCharLength > 1400) {
      issues.push({
        category: "FORMAT",
        severity: "WARNING",
        code: "LONG_QUESTION_PAGE_BREAK",
        questionOrder: qNum,
        message: `Câu ${qNum} khá dài (${totalCharLength} ký tự), cần kiểm tra ngắt trang A4 để tránh bị chia đôi.`,
      });
    }
  }

  // 7. Total points match
  const roundedTotal = Number(totalPoints.toFixed(2));
  if (Math.abs(roundedTotal - exam.total_points) > 0.05) {
    issues.push({
      category: "CONTENT",
      severity: "ERROR",
      code: "TOTAL_POINTS_MISMATCH",
      message: `Tổng điểm các câu hỏi (${roundedTotal}đ) không khớp tổng điểm đề thi (${exam.total_points}đ).`,
    });
  }

  // 8. Matrix consistency check (if created from blueprint)
  const bpSnap = safeJsonParse<{ items?: ExamBlueprintItemRecord[] }>(
    version.blueprint_snapshot_json,
    {}
  );
  if (bpSnap.items && bpSnap.items.length > 0) {
    const expectedCount = bpSnap.items.reduce((s, i) => s + i.question_count, 0);
    if (questions.length !== expectedCount) {
      issues.push({
        category: "CONTENT",
        severity: "WARNING",
        code: "MATRIX_COUNT_DRIFT",
        message: `Số câu hiện tại (${questions.length}) đang lệch so với Ma trận ban đầu (${expectedCount} câu).`,
      });
    }
  }

  // 9. Format checks: Header, Font size, Margins, Line spacing
  const headerCfg = safeJsonParse<{
    church_name?: string;
    exam_title?: string;
  }>(version.header_config_json, {});
  if (!headerCfg.exam_title?.trim()) {
    issues.push({
      category: "FORMAT",
      severity: "WARNING",
      code: "MISSING_HEADER_TITLE",
      message: "Thiếu tiêu đề đề thi trong phần Header bản in.",
    });
  }
  if (format.font_size_pt < 10 || format.font_size_pt > 14) {
    issues.push({
      category: "FORMAT",
      severity: "WARNING",
      code: "UNUSUAL_FONT_SIZE",
      message: `Cỡ chữ ${format.font_size_pt}pt nằm ngoài chuẩn in đề thi (10–14pt).`,
    });
  }
  if (format.margin_left_mm < 10 || format.margin_right_mm < 10) {
    issues.push({
      category: "FORMAT",
      severity: "WARNING",
      code: "NARROW_MARGINS",
      message: "Lề giấy A4 quá hẹp (< 10mm), có nguy cơ bị cắt chữ khi in.",
    });
  }

  const errorCount = issues.filter((i) => i.severity === "ERROR").length;
  const warningCount = issues.filter((i) => i.severity === "WARNING").length;

  return {
    valid: errorCount === 0,
    errorCount,
    warningCount,
    calculatedPoints: roundedTotal,
    targetPoints: exam.total_points,
    issues,
  };
}

