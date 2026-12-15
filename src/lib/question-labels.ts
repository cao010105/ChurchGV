import type {
  DifficultyLevel,
  QuestionStatus,
  QuestionType,
} from "@/types/domain";

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  SINGLE_CHOICE: "Trắc nghiệm 1 đáp án",
  MULTIPLE_CHOICE: "Trắc nghiệm nhiều đáp án",
  TRUE_FALSE: "Đúng / Sai",
  FILL_IN_BLANK: "Điền vào chỗ trống",
  MATCHING: "Nối cột",
  SHORT_ESSAY: "Tự luận ngắn",
  LONG_ESSAY: "Tự luận dài",
  IMAGE_BASED: "Câu hỏi có hình ảnh",
  PASSAGE_SCRIPTURE: "Đoạn văn / Kinh Thánh",
};

export const DIFFICULTY_LABELS: Record<DifficultyLevel, string> = {
  REMEMBER: "Nhận biết",
  UNDERSTAND: "Thông hiểu",
  APPLY: "Vận dụng",
  ANALYZE: "Vận dụng cao",
};

export const QUESTION_STATUS_META: Record<
  QuestionStatus,
  {
    label: string;
    variant:
      | "default"
      | "navy"
      | "success"
      | "warning"
      | "orange"
      | "danger"
      | "muted";
  }
> = {
  DRAFT: { label: "Bản nháp", variant: "default" },
  PENDING: { label: "Chờ phê duyệt", variant: "warning" },
  APPROVED: { label: "Đã phê duyệt", variant: "success" },
  REVISION_REQUIRED: { label: "Cần chỉnh sửa", variant: "orange" },
  REJECTED: { label: "Đã từ chối", variant: "danger" },
  ARCHIVED: { label: "Đã lưu trữ", variant: "muted" },
};

