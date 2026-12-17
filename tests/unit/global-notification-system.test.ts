import { describe, expect, it } from "vitest";
import {
  buildClassCreatedNotification,
  buildEscalationNotification,
  buildExamExportNotification,
  buildQuestionCreatedNotification,
  dismissActiveNotification,
  enqueueNotification,
  formatRealEmailDeliveryStatus,
  INITIAL_QUEUE_STATE,
} from "@/components/notifications/notification-queue";

describe("Global Smart Notification System – Queue & Dynamic Payloads", () => {
  it("builds dynamic question creation & edit notifications without hardcoding", () => {
    const created = buildQuestionCreatedNotification({
      isEdit: false,
      questionText: "Bí tích Rửa Tội ban ơn gì cho người lãnh nhận?",
      questionCode: "NHCH-TS1-0012",
      departmentName: "Ngành Thiếu",
      className: "Thêm sức 1",
      subjectName: "Giáo lý Căn bản",
      topicName: "Bí Tích Khai Tâm",
      submittedForApproval: true,
    });

    expect(created.type).toBe("SUCCESS");
    expect(created.title).toBe("Thêm câu hỏi thành công!");
    expect(created.message).toContain("Bí tích Rửa Tội");
    expect(created.details).toEqual([
      { label: "Ngành", value: "Ngành Thiếu" },
      { label: "Lớp", value: "Thêm sức 1" },
      { label: "Môn học", value: "Giáo lý Căn bản" },
      { label: "Chủ đề", value: "Bí Tích Khai Tâm" },
      { label: "Mã câu hỏi", value: "NHCH-TS1-0012" },
    ]);
    expect(created.statusText).toContain("Chờ phê duyệt");

    const edited = buildQuestionCreatedNotification({
      isEdit: true,
      questionText: "Nội dung đã cập nhật",
      questionCode: "NHCH-TS1-0012",
      submittedForApproval: false,
    });
    expect(edited.title).toBe("Cập nhật câu hỏi thành công!");
    expect(edited.statusText).toContain("Bản nháp");
  });

  it("builds dynamic class creation notification with department and timestamp", () => {
    const clsNotif = buildClassCreatedNotification({
      isSector: false,
      className: "Thêm sức 2",
      classCode: "THEM_SUC_2",
      departmentName: "Ngành Thiếu",
      createdAt: "2026-12-17T02:00:00.000Z",
    });

    expect(clsNotif.type).toBe("SUCCESS");
    expect(clsNotif.title).toBe("Thêm lớp thành công!");
    expect(clsNotif.message).toContain("Thêm sức 2");
    expect(clsNotif.message).toContain("Ngành Thiếu");
    expect(clsNotif.details?.some((d) => d.label === "Mã lớp" && d.value === "THEM_SUC_2")).toBe(true);
  });

  it("reflects real Email Provider status on escalation and never fakes email success", () => {
    const sentEsc = buildEscalationNotification({
      questionCode: "NHCH-01",
      escalatorName: "Huynh trưởng A",
      reason: "Cần Cha thẩm định thần học",
      notifications: [{ status: "SENT", recipient_email: "cha@church.org" }],
    });
    expect(sentEsc.type).toBe("SUCCESS");
    expect(
      sentEsc.details?.some(
        (d) => d.label === "Trạng thái Email" && d.value.includes("thành công")
      )
    ).toBe(true);

    const failedEsc = buildEscalationNotification({
      questionCode: "NHCH-01",
      reason: "Cần Cha thẩm định thần học",
      notifications: [
        { status: "FAILED", recipient_email: "cha@church.org", last_error: "Resend 503" },
      ],
    });
    expect(failedEsc.type).toBe("WARNING");
    expect(
      failedEsc.details?.some(
        (d) => d.label === "Trạng thái Email" && d.value.includes("Resend 503")
      )
    ).toBe(true);

    expect(formatRealEmailDeliveryStatus([])).toContain("chờ cấu hình");
  });

  it("builds exam export notification for DOCX and PDF", () => {
    const pdf = buildExamExportNotification({
      examTitle: "Thi Học Kỳ II - Thêm sức 2",
      format: "PDF",
      questionCount: 20,
      variantCount: 2,
    });
    expect(pdf.type).toBe("SUCCESS");
    expect(pdf.title).toBe("Xuất đề thi thành công!");
    expect(pdf.details?.some((d) => d.value === "PDF (.pdf)")).toBe(true);
    expect(pdf.details?.some((d) => d.value === "20 câu")).toBe(true);
    expect(pdf.details?.some((d) => d.value === "2 mã đề")).toBe(true);
  });

  it("queues sequential notifications without overlapping and replaces LOADING only after backend confirmation", () => {
    let state = INITIAL_QUEUE_STATE;

    // 1. Operation starts -> LOADING
    state = enqueueNotification(state, {
      type: "LOADING",
      title: "Đang xuất PDF...",
      message: "Vui lòng chờ",
    });
    expect(state.active?.type).toBe("LOADING");

    // 2. Backend confirms SUCCESS -> replaces LOADING immediately
    state = enqueueNotification(state, {
      type: "SUCCESS",
      title: "Xuất PDF thành công!",
      message: "Đã tạo file PDF",
    });
    expect(state.active?.type).toBe("SUCCESS");
    expect(state.pending).toHaveLength(0);

    // 3. Second notification arrives while first is still open -> queued, not stacked
    state = enqueueNotification(state, {
      type: "ERROR",
      title: "Gửi email thất bại",
      message: "Provider 503",
    });
    expect(state.active?.title).toBe("Xuất PDF thành công!");
    expect(state.pending).toHaveLength(1);

    // 4. Dismiss first -> second becomes active
    state = dismissActiveNotification(state);
    expect(state.active?.type).toBe("ERROR");
    expect(state.active?.title).toBe("Gửi email thất bại");
    expect(state.pending).toHaveLength(0);

    // 5. Dismiss second -> empty
    state = dismissActiveNotification(state);
    expect(state.active).toBeNull();
  });
});

