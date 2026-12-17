import type { ActivityLogRecord } from "@/types/domain";

const ACTION_LABELS: Record<string, string> = {
  LOGIN_SUCCESS: "Đăng nhập",
  LOGOUT: "Đăng xuất",
  LOGIN_BLOCKED_DISABLED: "Chặn đăng nhập (tài khoản bị khóa)",
  LOGIN_BLOCKED_PENDING: "Chặn đăng nhập (chờ duyệt)",
  USER_AUTO_REGISTERED: "Tự động tạo tài khoản",
  USER_CREATE: "Tạo tài khoản",
  USER_UPDATE: "Cập nhật tài khoản",
  PROFILE_UPDATE: "Cập nhật hồ sơ",
  SECTOR_CREATE: "Tạo ngành học",
  CLASS_CREATE: "Tạo lớp học",
  CLASS_UPDATE: "Cập nhật lớp học",
  SUBJECT_CREATE: "Tạo môn học",
  SUBJECT_UPDATE: "Cập nhật môn học",
  SCHOOL_YEAR_CREATE: "Tạo năm học",
  SCHOOL_YEAR_UPDATE: "Cập nhật năm học",
  SCHOOL_YEAR_DELETE: "Xóa năm học",
  TERM_CREATE: "Tạo học kỳ",
  TERM_UPDATE: "Cập nhật học kỳ",
  TERM_DELETE: "Xóa học kỳ",
  LESSON_CREATE: "Tạo bài học",
  LESSON_UPDATE: "Cập nhật bài học",
  LESSON_DELETE: "Xóa bài học",
  TOPIC_CREATE: "Tạo chủ đề",
  TOPIC_UPDATE: "Cập nhật chủ đề",
  TOPIC_DELETE: "Xóa chủ đề",
  QUESTION_CREATE: "Tạo câu hỏi",
  QUESTION_NEW_VERSION: "Tạo phiên bản câu hỏi",
  QUESTION_SUBMIT: "Gửi duyệt câu hỏi",
  QUESTION_APPROVE_STEP1: "Phê duyệt bước 1",
  QUESTION_APPROVE_FINAL: "Phê duyệt chính thức",
  QUESTION_ESCALATE_TO_PRIEST: "Chuyển câu hỏi lên Cha phê duyệt",
  APPROVAL_NO_RECIPIENT_WARNING: "Cảnh báo chưa có người nhận thông báo duyệt",
  EMAIL_NOTIFICATION_RETRY: "Gửi lại email thông báo phê duyệt",
  EMAIL_CONFIG_UPDATE: "Cập nhật cấu hình Email thông báo",
  QUESTION_REJECT: "Từ chối câu hỏi",
  QUESTION_REQUEST_REVISION: "Yêu cầu chỉnh sửa",
  QUESTION_ARCHIVE: "Lưu trữ câu hỏi",
  QUESTION_RESTORE: "Khôi phục câu hỏi",
  BLUEPRINT_CREATE: "Tạo ma trận đề thi",
  BLUEPRINT_UPDATE: "Cập nhật ma trận đề thi",
  BLUEPRINT_DELETE: "Xóa ma trận đề thi",
  BLUEPRINT_VALIDATE: "Xác nhận ma trận",
  EXAM_GENERATE: "Tạo đề thi",
  EXAM_EDIT: "Chỉnh sửa đề thi",
  EXAM_LOCK: "Khóa đề thi",
  EXAM_EXPORT_DOCX: "Xuất đề Word",
  EXAM_EXPORT_PDF: "Xuất đề PDF",
  AI_ASSIST_QUESTION: "AI hỗ trợ soạn câu hỏi",
  AI_REVIEW_QUESTION: "AI rà soát câu hỏi",
  AI_ANALYZE_OUTLINE: "AI phân tích đề cương",
  BACKUP_CREATE: "Sao lưu dữ liệu",
};

const ENTITY_LABELS: Record<string, string> = {
  User: "Tài khoản",
  Class: "Ngành / Lớp",
  Subject: "Môn học",
  SchoolYear: "Năm học",
  Term: "Học kỳ",
  Lesson: "Bài học",
  Topic: "Chủ đề",
  Question: "Câu hỏi",
  ExamBlueprint: "Ma trận đề thi",
  Exam: "Đề thi",
  AI: "Trợ lý AI",
  SystemBackup: "Sao lưu hệ thống",
  ApprovalNotification: "Thông báo Email phê duyệt",
  SystemSettings: "Cài đặt hệ thống",
};

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: "Quản trị tối cao",
  EDU_ADMIN: "Quản trị giáo dục",
  EDUCATION_ADMIN: "Quản trị giáo dục",
  PRIEST_APPROVER: "Cha phê duyệt",
  SENIOR_LEADER_APPROVER: "Huynh trưởng cấp cao",
  TEACHER_LEADER: "Giáo lý viên / Huynh trưởng",
  VIEWER: "Người xem",
};

const STATUS_LABELS: Record<string, string> = {
  ACTIVE: "Đang hoạt động",
  PENDING: "Chờ duyệt",
  SUSPENDED: "Tạm khóa",
  DISABLED: "Vô hiệu hóa",
  ARCHIVED: "Đã lưu trữ",
  HIDDEN: "Đã ẩn",
  DRAFT: "Bản nháp",
  APPROVED: "Đã phê duyệt",
  REJECTED: "Bị từ chối",
  REVISION_REQUIRED: "Yêu cầu chỉnh sửa",
};

const QUESTION_TYPE_LABELS: Record<string, string> = {
  SINGLE_CHOICE: "Trắc nghiệm 1 đáp án",
  MULTIPLE_CHOICE: "Trắc nghiệm nhiều đáp án",
  TRUE_FALSE: "Đúng / Sai",
  FILL_BLANK: "Điền vào chỗ trống",
  MATCHING: "Nối cột",
  SHORT_ESSAY: "Tự luận ngắn",
  LONG_ESSAY: "Tự luận dài",
  IMAGE_QUESTION: "Câu hỏi có hình ảnh",
  PASSAGE_BIBLE: "Câu hỏi đoạn Kinh Thánh",
};

const CONTENT_GROUP_LABELS: Record<string, string> = {
  GENERAL: "Kiến thức chung",
  DOCTRINE: "Giáo lý",
  BIBLE: "Kinh Thánh",
  THEOLOGY: "Thần học",
};

const SELECTION_MODE_LABELS: Record<string, string> = {
  AUTO: "Tự động",
  MANUAL: "Thủ công",
  HYBRID: "Kết hợp",
};

const EXPORT_TYPE_LABELS: Record<string, string> = {
  STUDENT_PAPER: "Đề thi",
  ANSWER_KEY: "Đáp án",
  ANSWER_WITH_EXPLANATION: "Đáp án kèm giải thích",
};

const FIELD_LABELS: Record<string, string> = {
  name: "Tên",
  title: "Tiêu đề",
  code: "Mã",
  email: "Email",
  full_name: "Họ và tên",
  phone: "Số điện thoại",
  status: "Trạng thái",
  roles: "Vai trò",
  assignedRole: "Vai trò",
  description: "Mô tả",
  reason: "Lý do",
  content_group: "Nhóm nội dung",
  question_type: "Loại câu hỏi",
  totalQuestions: "Số câu hỏi",
  totalPoints: "Tổng điểm",
  variantCount: "Số mã đề",
  questionCount: "Số câu hỏi",
  mode: "Chế độ",
  exportType: "Loại tài liệu",
  examCode: "Mã đề",
  versionNumber: "Phiên bản",
  policyName: "Quy trình",
};

function safeParseJson(raw: string | undefined): Record<string, unknown> {
  if (!raw || typeof raw !== "string") return {};
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
}

function asString(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return "";
}

function translateEnum(value: unknown): string {
  const s = asString(value);
  if (!s) return "";
  return (
    STATUS_LABELS[s] ??
    ROLE_LABELS[s] ??
    QUESTION_TYPE_LABELS[s] ??
    CONTENT_GROUP_LABELS[s] ??
    SELECTION_MODE_LABELS[s] ??
    EXPORT_TYPE_LABELS[s] ??
    s
  );
}

function formatRoleList(roles: unknown): string {
  if (!Array.isArray(roles) || roles.length === 0) return "";
  return roles.map((r) => ROLE_LABELS[asString(r)] ?? asString(r)).filter(Boolean).join(", ");
}

function formatGenericChanges(data: Record<string, unknown>): string {
  const parts: string[] = [];

  for (const [key, value] of Object.entries(data)) {
    if (value === undefined || value === null || value === "") continue;
    // Skip internal technical IDs and raw relation arrays
    if (
      key === "id" ||
      key.endsWith("_id") ||
      key.endsWith("_ids") ||
      key.endsWith("Id") ||
      key === "node_type" ||
      key === "scopes"
    ) {
      continue;
    }

    const label = FIELD_LABELS[key];
    if (!label) continue;

    if (Array.isArray(value)) {
      if (value.length === 0) continue;
      const formatted = value.map((item) => translateEnum(item)).filter(Boolean).join(", ");
      if (formatted) parts.push(`${label}: ${formatted}`);
      continue;
    }

    if (typeof value === "object") continue;

    const text = translateEnum(value);
    if (text) parts.push(`${label}: ${text}`);
  }

  return parts.join(" • ");
}

export function formatAuditAction(action: string): string {
  return ACTION_LABELS[action] ?? action.replace(/_/g, " ").toLowerCase();
}

export function formatAuditEntity(entityType: string): string {
  return ENTITY_LABELS[entityType] ?? entityType;
}

export function formatAuditDetails(log: ActivityLogRecord): string {
  const c = safeParseJson(log.changes_json);
  const m = safeParseJson(log.metadata_json);

  switch (log.action) {
    case "LOGIN_SUCCESS":
      return "Đăng nhập thành công vào hệ thống";
    case "LOGOUT":
      return "Đăng xuất khỏi hệ thống";
    case "LOGIN_BLOCKED_DISABLED": {
      const statusText = translateEnum(m.status);
      return statusText
        ? `Từ chối đăng nhập vì tài khoản đang ở trạng thái ${statusText}`
        : "Từ chối đăng nhập vì tài khoản đã bị khóa";
    }
    case "LOGIN_BLOCKED_PENDING":
      return "Từ chối đăng nhập vì tài khoản đang chờ quản trị viên phê duyệt";

    case "USER_AUTO_REGISTERED": {
      const role = translateEnum(c.assignedRole);
      const status = translateEnum(c.status);
      const parts = [role ? `vai trò ${role}` : "", status ? `trạng thái ${status}` : ""].filter(
        Boolean
      );
      return parts.length > 0
        ? `Khởi tạo tài khoản với ${parts.join(", ")}`
        : "Tự động khởi tạo tài khoản mới";
    }

    case "USER_CREATE": {
      const email = asString(c.email);
      const roles = formatRoleList(c.roles);
      const status = translateEnum(c.status);
      const bits = [
        email ? `Tạo tài khoản ${email}` : "Tạo tài khoản mới",
        roles ? `vai trò: ${roles}` : "",
        status ? `trạng thái: ${status}` : "",
      ].filter(Boolean);
      return bits.join(" • ");
    }

    case "USER_UPDATE": {
      const summary = formatGenericChanges(c);
      return summary ? `Cập nhật tài khoản (${summary})` : "Cập nhật thông tin tài khoản";
    }

    case "PROFILE_UPDATE": {
      const summary = formatGenericChanges(c);
      return summary ? `Cập nhật hồ sơ (${summary})` : "Cập nhật thông tin cá nhân";
    }

    case "SECTOR_CREATE": {
      const name = asString(c.name);
      const code = asString(c.code);
      if (name && code) return `Tạo ngành "${name}" (Mã: ${code})`;
      if (name) return `Tạo ngành "${name}"`;
      return "Tạo ngành học mới";
    }

    case "CLASS_CREATE": {
      const name = asString(c.name);
      const code = asString(c.code);
      if (name && code) return `Tạo lớp "${name}" (Mã: ${code})`;
      if (name) return `Tạo lớp "${name}"`;
      return "Tạo lớp học mới";
    }

    case "CLASS_UPDATE": {
      const summary = formatGenericChanges(c);
      return summary ? `Cập nhật lớp (${summary})` : "Cập nhật thông tin lớp học";
    }

    case "SUBJECT_CREATE": {
      const name = asString(c.name);
      const group = translateEnum(c.content_group);
      const parts = [
        name ? `Tạo môn học "${name}"` : "Tạo môn học mới",
        group ? `nhóm ${group}` : "",
      ].filter(Boolean);
      return parts.join(" • ");
    }

    case "SUBJECT_UPDATE": {
      const summary = formatGenericChanges(c);
      return summary ? `Cập nhật môn học (${summary})` : "Cập nhật thông tin môn học";
    }

    case "SCHOOL_YEAR_CREATE": {
      const name = asString(c.name);
      return name ? `Tạo năm học "${name}"` : "Tạo năm học mới";
    }

    case "TERM_CREATE": {
      const name = asString(c.name);
      return name ? `Tạo học kỳ "${name}"` : "Tạo học kỳ mới";
    }

    case "LESSON_CREATE": {
      const title = asString(c.title);
      return title ? `Thêm bài học "${title}"` : "Thêm bài học mới";
    }

    case "TOPIC_CREATE": {
      const name = asString(c.name);
      return name ? `Thêm chủ đề "${name}"` : "Thêm chủ đề mới";
    }

    case "QUESTION_CREATE": {
      const code = asString(c.code);
      const qType = translateEnum(c.question_type);
      const group = translateEnum(c.content_group);
      const isBatch = Boolean(asString(c.batchImportId));
      const detailBits = [qType, group ? `nhóm ${group}` : "", isBatch ? "nhập từ Excel" : ""].filter(
        Boolean
      );
      const prefix = code ? `Tạo câu hỏi ${code}` : "Tạo câu hỏi mới";
      return detailBits.length > 0 ? `${prefix} (${detailBits.join(" – ")})` : prefix;
    }

    case "QUESTION_NEW_VERSION": {
      const ver = asString(c.versionNumber);
      return ver
        ? `Tạo phiên bản v${ver} để chỉnh sửa câu hỏi`
        : "Tạo phiên bản mới để chỉnh sửa câu hỏi";
    }

    case "QUESTION_SUBMIT": {
      const policy = asString(c.policyName);
      const steps = asString(c.requiredSteps);
      if (policy) return `Gửi phê duyệt (${policy})`;
      if (steps) return `Gửi phê duyệt (${steps} cấp)`;
      return "Gửi câu hỏi vào hàng chờ phê duyệt";
    }

    case "QUESTION_APPROVE_STEP1":
      return "Đạt phê duyệt bước 1, chuyển Cha phê duyệt bổ sung";

    case "QUESTION_APPROVE_FINAL":
      return "Phê duyệt chính thức và đưa vào Ngân hàng câu hỏi";

    case "QUESTION_REJECT": {
      const reason = asString(c.reason);
      return reason ? `Từ chối câu hỏi. Lý do: ${reason}` : "Từ chối câu hỏi";
    }

    case "QUESTION_REQUEST_REVISION": {
      const reason = asString(c.reason);
      return reason ? `Yêu cầu chỉnh sửa. Lý do: ${reason}` : "Yêu cầu chỉnh sửa câu hỏi";
    }

    case "QUESTION_ARCHIVE": {
      const before = translateEnum(c.status_before);
      return before
        ? `Lưu trữ câu hỏi (từ trạng thái ${before})`
        : "Chuyển câu hỏi sang trạng thái Đã lưu trữ";
    }

    case "QUESTION_RESTORE": {
      const after = translateEnum(c.status_after);
      return after
        ? `Khôi phục câu hỏi về trạng thái ${after}`
        : "Khôi phục câu hỏi từ kho lưu trữ";
    }

    case "BLUEPRINT_CREATE": {
      const code = asString(c.code);
      const totalQ = asString(c.totalQuestions);
      const totalP = asString(c.totalPoints);
      const stats = [totalQ ? `${totalQ} câu` : "", totalP ? `${totalP} điểm` : ""].filter(Boolean);
      const prefix = code ? `Tạo ma trận ${code}` : "Tạo ma trận đề thi";
      return stats.length > 0 ? `${prefix} (${stats.join(", ")})` : prefix;
    }

    case "BLUEPRINT_UPDATE": {
      const title = asString(c.title);
      const totalQ = asString(c.totalQuestions);
      const totalP = asString(c.totalPoints);
      const stats = [totalQ ? `${totalQ} câu` : "", totalP ? `${totalP} điểm` : ""].filter(Boolean);
      const prefix = title ? `Cập nhật ma trận "${title}"` : "Cập nhật ma trận đề thi";
      return stats.length > 0 ? `${prefix} (${stats.join(", ")})` : prefix;
    }

    case "BLUEPRINT_DELETE": {
      const title = asString(c.title);
      return title ? `Xóa ma trận "${title}"` : "Xóa ma trận đề thi";
    }

    case "BLUEPRINT_VALIDATE": {
      const totalQ = asString(c.totalQuestions);
      const totalP = asString(c.totalPoints);
      const stats = [totalQ ? `${totalQ} câu` : "", totalP ? `${totalP} điểm` : ""].filter(Boolean);
      return stats.length > 0
        ? `Xác nhận ma trận hợp lệ (${stats.join(", ")})`
        : "Xác nhận ma trận đề thi hợp lệ";
    }

    case "EXAM_GENERATE": {
      const code = asString(c.code);
      const mode = translateEnum(c.mode);
      const variants = asString(c.variantCount);
      const totalQ = asString(c.questionCount);
      const stats = [
        mode ? `chế độ ${mode}` : "",
        variants ? `${variants} mã đề` : "",
        totalQ ? `${totalQ} câu` : "",
      ].filter(Boolean);
      const prefix = code ? `Tạo đề thi ${code}` : "Tạo đề thi mới";
      return stats.length > 0 ? `${prefix} (${stats.join(", ")})` : prefix;
    }

    case "EXAM_EDIT": {
      const examCode = asString(c.examCode);
      const count = asString(c.questionCount);
      const parts = [
        examCode ? `Chỉnh sửa mã đề ${examCode}` : "Chỉnh sửa đề thi",
        count ? `${count} câu hỏi` : "",
      ].filter(Boolean);
      return parts.join(" • ");
    }

    case "EXAM_LOCK": {
      const examCode = asString(c.examCode);
      const count = asString(c.questionCount);
      const parts = [
        examCode ? `Khóa chính thức mã đề ${examCode}` : "Khóa chính thức đề thi",
        count ? `${count} câu hỏi` : "",
      ].filter(Boolean);
      return parts.join(" • ");
    }

    case "EXAM_EXPORT_DOCX":
    case "EXAM_EXPORT_PDF": {
      const formatLabel = log.action === "EXAM_EXPORT_DOCX" ? "Word" : "PDF";
      const exportType = translateEnum(c.exportType);
      const variants = asString(c.variantCount);
      const stats = [exportType, variants ? `${variants} mã đề` : ""].filter(Boolean);
      return stats.length > 0
        ? `Xuất tệp ${formatLabel} (${stats.join(", ")})`
        : `Xuất tệp đề thi định dạng ${formatLabel}`;
    }

    case "AI_ASSIST_QUESTION":
      return "Sử dụng trợ lý AI hỗ trợ soạn câu hỏi";
    case "AI_REVIEW_QUESTION":
      return "Sử dụng trợ lý AI rà soát nội dung câu hỏi";
    case "AI_ANALYZE_OUTLINE":
      return "Sử dụng trợ lý AI phân tích đề cương";

    case "BACKUP_CREATE": {
      const sheetCount = asString(m.sheetCount);
      return sheetCount
        ? `Tạo bản sao lưu dữ liệu hệ thống (${sheetCount} bảng dữ liệu)`
        : "Tạo bản sao lưu toàn bộ dữ liệu hệ thống";
    }

    default: {
      const fallback = formatGenericChanges(c);
      return fallback || formatAuditAction(log.action);
    }
  }
}

