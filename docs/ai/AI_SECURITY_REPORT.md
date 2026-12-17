# AI SECURITY & QL-01 GOVERNANCE REPORT — CHURCH GV

> **Ngày kiểm toán bảo mật:** 2026-12-15  
> **Mục tiêu đặc biệt:** Số trường hợp AI tự phê duyệt câu hỏi chính thức = **0 (ZERO)**.

---

## 1. Ma trận Kiểm soát Bảo mật đã triển khai ở Backend

| # | Yêu cầu bảo mật | Cơ chế thực thi trong code | Trạng thái |
|---|---|---|---|
| 1 | **Server-side API Keys** | `GOOGLE_GENERATIVE_AI_API_KEY` chỉ đọc trong `provider-manager.ts` (server-side). Không có tiền tố `NEXT_PUBLIC_`. `redactSecrets()` tự ẩn key trước khi ghi log. | Đạt |
| 2 | **QL-01 Approval Guard** | `AiApprovalGuard` cấm cứng 10 hành động (`APPROVE_QUESTION`, `REJECT_QUESTION`, `CHANGE_APPROVAL_STATUS`, `BYPASS_APPROVAL`, `MODIFY_APPROVED_VERSION`...) và ép `AiQuestionCreatorAgent.saveDrafts()` luôn lưu `status: "DRAFT"` (`submit_immediately: false`). | Đạt |
| 3 | **RBAC 3 lớp & Data Scope** | `AiPermissionGuard` kế thừa `assertPermission()` (`ai:*`, `knowledge:*`) + `assertScopeAccess()` (`CLASS`, `SUBJECT`, `CONTENT_GROUP`). `canActorAccessDocument()` chặn giáo viên xem tài liệu `ADMIN_ONLY` hoặc ngoài lớp phụ trách. | Đạt |
| 4 | **Chống Prompt Injection** | `PromptInjectionGuard` phát hiện mẫu tiêm lệnh tiếng Anh & tiếng Việt, chặn ngay (400 + ghi `BLOCKED` audit), đồng thời tách biệt `systemInstruction` với `<UNTRUSTED_DATA>` trong `AiPromptManager`. | Đạt |
| 5 | **Chống Hallucination (RAG)** | `HybridRagEngine` chỉ truy hồi tài liệu `approval_status === "APPROVED"`. Nếu không có nguồn đạt ngưỡng, `AiBibleKnowledgeAgent` từ chối kết luận (`insufficientEvidence: true`). | Đạt |
| 6 | **Chống lộ đề thi chưa phát hành** | `AiLearningAssistantAgent` chặn cứng yêu cầu đòi tiết lộ đề thi chưa phát hành / đáp án mật (`AI_RESTRICTED_EXAM_ACCESS` – 403 + ghi `BLOCKED` audit). | Đạt |
| 7 | **Bảo vệ dữ liệu trẻ em (PII)** | `AiAnalyticsAgent` chỉ xử lý dãy điểm tổng hợp ẩn danh, không gửi tên hay thông tin định danh học sinh tới mô hình AI. | Đạt |
| 8 | **Nhật ký bất biến** | `AI_Audit_Logs`, `ActivityLogs`, `QuestionApprovals` nằm trong `IMMUTABLE_SHEETS` — mọi lời gọi `deleteById` đều ném lỗi ở cả `GoogleSheetsStore` và `MemoryTableStore`. | Đạt |
| 9 | **Giới hạn chi phí & Quota** | `AiCostManager` kiểm tra hạn mức chi phí ngày/tháng (USD) và giới hạn lượt/người dùng/ngày trước mọi lệnh gọi LLM. | Đạt |
| 10 | **Kiểm soát tệp tải lên** | `AiDocumentReaderAgent` giới hạn tệp ≤ 10MB, kiểm tra nội dung trích xuất hợp lệ và giữ tài liệu mới ở trạng thái `PENDING`. | Đạt |
| 11 | **Công tắc tắt khẩn cấp (Kill-Switch)** | Đặt `ENABLE_AI_CENTER="false"` trên Vercel để vô hiệu hóa toàn bộ AI Center tức thì mà không ảnh hưởng hệ thống cốt lõi. | Đạt |

