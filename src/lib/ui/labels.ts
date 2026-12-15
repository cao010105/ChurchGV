import { DIFFICULTY_LABELS, QUESTION_TYPE_LABELS } from "@/lib/question-labels";

export const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: "Quản trị tối cao",
  EDU_ADMIN: "Quản trị giáo dục",
  EDUCATION_ADMIN: "Quản trị giáo dục",
  PRIEST_APPROVER: "Cha phê duyệt",
  SENIOR_LEADER_APPROVER: "Huynh trưởng cấp cao",
  TEACHER_LEADER: "Giáo lý viên / Huynh trưởng",
  VIEWER: "Người xem",
};

export const STATUS_LABELS: Record<string, string> = {
  ACTIVE: "Đang hoạt động",
  PENDING: "Chờ duyệt",
  SUSPENDED: "Tạm khóa",
  DISABLED: "Vô hiệu hóa",
  ARCHIVED: "Đã lưu trữ",
  HIDDEN: "Đang ẩn",
  DRAFT: "Bản nháp",
  APPROVED: "Đã phê duyệt",
  REJECTED: "Bị từ chối",
  REVISION_REQUIRED: "Yêu cầu chỉnh sửa",
  VALIDATED: "Đã xác nhận",
};

export const CONTENT_GROUP_LABELS: Record<string, string> = {
  GENERAL: "Kiến thức chung",
  DOCTRINE: "Giáo lý",
  BIBLE: "Kinh Thánh",
  THEOLOGY: "Thần học",
};

export const SELECTION_MODE_LABELS: Record<string, string> = {
  AUTO: "Tự động",
  MANUAL: "Thủ công",
  HYBRID: "Kết hợp",
};

const SETTING_KEY_LABELS: Record<string, string> = {
  "app.display_name": "Tên hiển thị hệ thống",
  "app.name": "Tên hiển thị hệ thống",
  "auth.default_role": "Vai trò mặc định khi đăng nhập",
  "default.role": "Vai trò mặc định",
  "question.difficulty_levels": "Danh sách mức độ câu hỏi",
  "difficulty.levels": "Danh sách mức độ câu hỏi",
  "approval.require_priest_for_doctrine": "Yêu cầu Cha duyệt nội dung Giáo lý",
  "exam.default_duration_minutes": "Thời gian làm bài mặc định (phút)",
  "church.parish_name": "Tên Giáo xứ",
  "church.diocese_name": "Tên Giáo phận",
};

const SETTING_CATEGORY_LABELS: Record<string, string> = {
  GENERAL: "Chung",
  AUTH: "Tài khoản",
  QUESTION: "Câu hỏi",
  APPROVAL: "Phê duyệt",
  EXAM: "Đề thi",
  SYSTEM: "Hệ thống",
};

export function formatRoleLabel(role: string): string {
  return ROLE_LABELS[role] ?? "Người dùng";
}

export function formatStatusLabel(status: string): string {
  return STATUS_LABELS[status] ?? status;
}

export function formatContentGroupLabel(group: string): string {
  return CONTENT_GROUP_LABELS[group] ?? group;
}

export function formatSelectionModeLabel(mode: string): string {
  return SELECTION_MODE_LABELS[mode] ?? mode;
}

export function formatQuestionTypeLabel(type: string): string {
  if (type === "ANY") return "Bất kỳ loại câu";
  return (QUESTION_TYPE_LABELS as Record<string, string>)[type] ?? type;
}

export function formatDifficultyLabel(level: string): string {
  if (level === "ANY") return "Mọi mức độ";
  return (DIFFICULTY_LABELS as Record<string, string>)[level] ?? level;
}

export function formatSettingKey(key: string): string {
  return SETTING_KEY_LABELS[key] ?? key.replace(/[._]/g, " ");
}

export function formatSettingCategory(category: string): string {
  return SETTING_CATEGORY_LABELS[category] ?? category;
}

export function formatSettingValue(valueJson: string): string {
  if (!valueJson) return "—";
  try {
    const parsed = JSON.parse(valueJson);
    if (typeof parsed === "boolean") return parsed ? "Bật" : "Tắt";
    if (typeof parsed === "number") return String(parsed);
    if (typeof parsed === "string") {
      return ROLE_LABELS[parsed] ?? STATUS_LABELS[parsed] ?? parsed;
    }
    if (Array.isArray(parsed)) {
      return parsed
        .map((item) => {
          if (typeof item === "string") {
            return (
              ROLE_LABELS[item] ??
              STATUS_LABELS[item] ??
              (DIFFICULTY_LABELS as Record<string, string>)[item] ??
              item
            );
          }
          if (item && typeof item === "object" && "label" in item) {
            return String((item as { label: unknown }).label);
          }
          return String(item);
        })
        .join(", ");
    }
    if (parsed && typeof parsed === "object") {
      return Object.values(parsed as Record<string, unknown>)
        .map((v) => String(v))
        .join(" • ");
    }
    return String(parsed);
  } catch {
    return valueJson.replace(/^"+|"+$/g, "");
  }
}
