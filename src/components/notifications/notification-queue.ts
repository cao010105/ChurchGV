import type {
  NotificationDetailRow,
  NotificationPayload,
  QueuedNotification,
} from "./types";

let seq = 0;

export function createNotificationId(): string {
  seq += 1;
  return `ntf_${Date.now()}_${seq}`;
}

export interface NotificationQueueState {
  active: QueuedNotification | null;
  pending: QueuedNotification[];
}

export const INITIAL_QUEUE_STATE: NotificationQueueState = {
  active: null,
  pending: [],
};

/**
 * Pure queue operations:
 * - Never stacks multiple overlapping dialogs.
 * - If active is LOADING and a non-LOADING result arrives, replaces LOADING immediately.
 * - Otherwise enqueues in FIFO order so sequential notifications display one after another.
 */
export function enqueueNotification(
  state: NotificationQueueState,
  payload: NotificationPayload
): NotificationQueueState {
  const item: QueuedNotification = {
    ...payload,
    id: payload.id ?? createNotificationId(),
    createdAt: Date.now(),
  };

  if (!state.active) {
    return { active: item, pending: state.pending };
  }

  // Replace active LOADING state directly when the operation finishes
  if (state.active.type === "LOADING" && item.type !== "LOADING") {
    return { active: item, pending: state.pending };
  }

  return {
    active: state.active,
    pending: [...state.pending, item],
  };
}

export function dismissActiveNotification(
  state: NotificationQueueState
): NotificationQueueState {
  if (state.pending.length === 0) {
    return { active: null, pending: [] };
  }
  const [next, ...rest] = state.pending;
  return { active: next, pending: rest };
}

export function clearNotificationQueue(): NotificationQueueState {
  return { active: null, pending: [] };
}

/**
 * Summarizes real Email Provider delivery records returned from backend.
 * Never claims email was sent unless backend confirmed status === "SENT".
 */
export function formatRealEmailDeliveryStatus(
  notifications?: Array<{ status: string; recipient_email?: string; last_error?: string }>
): string | null {
  if (!notifications || notifications.length === 0) {
    return "Thông báo email đang chờ cấu hình hoặc chưa tìm thấy người phê duyệt phù hợp trong phạm vi.";
  }
  const sent = notifications.filter((n) => n.status === "SENT").length;
  const failed = notifications.filter((n) => n.status === "FAILED").length;
  const pending = notifications.length - sent - failed;

  if (sent > 0 && failed === 0 && pending === 0) {
    return `Đã gửi email thông báo thành công đến ${sent} người phụ trách.`;
  }
  if (sent > 0 && failed > 0) {
    return `Đã gửi email đến ${sent} người; ${failed} email gửi thất bại (Quản trị viên có thể gửi lại trong Cài đặt).`;
  }
  if (failed > 0 && sent === 0) {
    const firstErr = notifications.find((n) => n.last_error)?.last_error;
    return firstErr
      ? `Chưa gửi được email thông báo (${firstErr}). Dữ liệu nghiệp vụ vẫn đã được lưu an toàn.`
      : "Chưa gửi được email thông báo (lỗi nhà cung cấp). Dữ liệu nghiệp vụ vẫn đã được lưu an toàn.";
  }
  return `Thông báo email đang ở trạng thái chờ xử lý (${pending} email).`;
}

/**
 * Helper payload builders for consistent, rich dynamic notifications.
 */
export function buildQuestionCreatedNotification(params: {
  isEdit: boolean;
  questionText: string;
  questionCode: string;
  departmentName?: string;
  className?: string;
  subjectName?: string;
  topicName?: string;
  submittedForApproval: boolean;
}): NotificationPayload {
  const shortText =
    params.questionText.length > 140
      ? `${params.questionText.slice(0, 139)}…`
      : params.questionText;

  const details: NotificationDetailRow[] = [
    ...(params.departmentName ? [{ label: "Ngành", value: params.departmentName }] : []),
    ...(params.className ? [{ label: "Lớp", value: params.className }] : []),
    ...(params.subjectName ? [{ label: "Môn học", value: params.subjectName }] : []),
    ...(params.topicName ? [{ label: "Chủ đề", value: params.topicName }] : []),
    ...(params.questionCode ? [{ label: "Mã câu hỏi", value: params.questionCode }] : []),
  ];

  return {
    type: "SUCCESS",
    title: params.isEdit
      ? "Cập nhật câu hỏi thành công!"
      : "Thêm câu hỏi thành công!",
    message: params.isEdit
      ? `Bạn đã cập nhật câu hỏi: "${shortText}"`
      : `Bạn đã thêm câu hỏi: "${shortText}"`,
    details,
    statusText: params.submittedForApproval
      ? "Đã lưu câu hỏi vào hệ thống và chuyển sang trạng thái Chờ phê duyệt."
      : "Đã lưu câu hỏi vào hệ thống ở trạng thái Bản nháp.",
    nextStepText: params.submittedForApproval
      ? "Yêu cầu phê duyệt đã được gửi đến Huynh trưởng cấp cao có quyền phê duyệt trong phạm vi lớp này."
      : "Bạn có thể rà soát lại trong mục Câu hỏi của tôi và gửi phê duyệt khi sẵn sàng.",
  };
}

export function buildClassCreatedNotification(params: {
  isSector: boolean;
  className: string;
  classCode: string;
  departmentName?: string;
  createdAt?: string;
}): NotificationPayload {
  const details: NotificationDetailRow[] = [
    { label: params.isSector ? "Tên ngành" : "Tên lớp", value: params.className },
    { label: params.isSector ? "Mã ngành" : "Mã lớp", value: params.classCode },
    ...(!params.isSector && params.departmentName
      ? [{ label: "Ngành trực thuộc", value: params.departmentName }]
      : []),
    {
      label: "Thời gian tạo",
      value: params.createdAt
        ? new Date(params.createdAt).toLocaleString("vi-VN")
        : new Date().toLocaleString("vi-VN"),
    },
  ];

  return {
    type: "SUCCESS",
    title: params.isSector ? "Thêm ngành thành công!" : "Thêm lớp thành công!",
    message: params.isSector
      ? `Đã thêm Ngành ${params.className} vào hệ thống.`
      : `Đã thêm lớp ${params.className} vào ${params.departmentName || "Ngành đã chọn"}.`,
    details,
    statusText: "Dữ liệu đã được lưu thành công và sẵn sàng sử dụng.",
  };
}

export function buildEscalationNotification(params: {
  questionCode: string;
  escalatorName?: string;
  reason: string;
  notifications?: Array<{ status: string; recipient_email?: string; last_error?: string }>;
}): NotificationPayload {
  const emailStatus = formatRealEmailDeliveryStatus(params.notifications);
  const hasEmailFailure =
    params.notifications &&
    params.notifications.length > 0 &&
    params.notifications.every((n) => n.status === "FAILED");

  return {
    type: hasEmailFailure ? "WARNING" : "SUCCESS",
    title: "Đã chuyển yêu cầu phê duyệt cấp cao!",
    message: `Câu hỏi ${params.questionCode} đã được chuyển lên Cha phê duyệt cấp cao.`,
    details: [
      { label: "Mã câu hỏi", value: params.questionCode },
      ...(params.escalatorName
        ? [{ label: "Người chuyển", value: params.escalatorName }]
        : []),
      { label: "Lý do chuyển", value: params.reason },
      { label: "Cấp tiếp nhận", value: "Cha – Phê duyệt cấp cao" },
      ...(emailStatus ? [{ label: "Trạng thái Email", value: emailStatus }] : []),
    ],
    statusText:
      "Chuyển cấp đã được ghi nhận vào lịch sử. Câu hỏi vẫn ở trạng thái Chờ Cha phê duyệt (chưa duyệt chính thức).",
    requireAcknowledge: true,
  };
}

export function buildExamExportNotification(params: {
  examTitle: string;
  format: "DOCX" | "PDF";
  questionCount: number;
  variantCount: number;
}): NotificationPayload {
  return {
    type: "SUCCESS",
    title: "Xuất đề thi thành công!",
    message: `Tệp đề thi "${params.examTitle}" đã được tạo và tải xuống thiết bị của bạn.`,
    details: [
      { label: "Tên đề thi", value: params.examTitle },
      {
        label: "Định dạng",
        value: params.format === "DOCX" ? "Word (.docx)" : "PDF (.pdf)",
      },
      { label: "Số câu hỏi", value: `${params.questionCount} câu` },
      { label: "Số mã đề", value: `${params.variantCount} mã đề` },
    ],
    statusText: "Tệp đã sẵn sàng để kiểm tra và in ấn khổ giấy A4.",
  };
}

