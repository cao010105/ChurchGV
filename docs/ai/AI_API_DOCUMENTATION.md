# AI API DOCUMENTATION — CHURCH GV (AI EXAM BANK)

> **Base URL (Production):** `https://church-gv.vercel.app`  
> **Authentication:** NextAuth v5 Session Cookie (Google OAuth 2.0)  
> **Error Format:** `{ "error": string, "code": string, "details"?: Array<{ path, message }> }`

---

## 1. AI Core & Governance APIs (Phase 1)

| Endpoint | Method | Quyền yêu cầu | Mô tả |
|---|---|---|---|
| `/api/ai/dashboard` | `GET` | `ai:view` | Tổng quan Trung tâm AI: thống kê tác vụ, token, chi phí, trạng thái 8 Trợ lý AI và nhật ký gần nhất |
| `/api/ai/config` | `GET` / `PATCH` | `ai:manage` | Xem / cập nhật provider (`gemini`/`fallback`), model, hạn mức chi phí ngày/tháng, giới hạn lượt/user/ngày và công tắc bật/tắt 8 Agents |
| `/api/ai/prompts` | `GET` / `POST` / `PATCH` | `ai:manage` | Liệt kê phiên bản prompt, tạo phiên bản mới, kích hoạt / khôi phục phiên bản cũ |
| `/api/ai/jobs/[id]` | `GET` | `ai:view` | Tra cứu tiến độ và kết quả tác vụ AI (chủ sở hữu hoặc Admin) |
| `/api/ai/usage` | `GET` | `ai:view_audit` | Thống kê token và chi phí theo ngày, tháng và từng Agent |
| `/api/ai/audit-logs` | `GET` | `ai:view_audit` | Xem Nhật ký hoạt động AI bất biến (`AI_Audit_Logs`) |
| `/api/ai/feedback` | `GET` / `POST` | `ai:view_audit` / `ai:view` | Xem hoặc gửi phản hồi chất lượng AI của giáo viên |

## 2. Question Intelligence APIs (Phase 2)

| Endpoint | Method | Quyền yêu cầu | Mô tả |
|---|---|---|---|
| `/api/ai/generate-questions` | `POST` | `ai:create` + `questions:create` | `mode: "generate"` sinh 1–10 câu theo Ngành → Lớp → Môn → Chủ đề; `mode: "save_drafts"` lưu bắt buộc ở trạng thái **`DRAFT`** (QL-01) |
| `/api/ai/review-question` | `POST` | `ai:view` | Chấm 8 tiêu chí chất lượng, gán trạng thái AI độc lập (`PASS`/`WARNING`/`FAIL`/`NEEDS_HUMAN_REVIEW`) và lưu bảng `AI_Reviews` |
| `/api/ai/detect-duplicates` | `POST` | `ai:view` | So khớp trùng hoàn toàn / tương đồng cao / liên quan với Ngân hàng câu hỏi (không tự xóa) |
| `/api/ai/classify-question` | `POST` | `ai:view` | Tự động đề xuất Ngành, Lớp, Môn, Chủ đề, Bài học, Dạng câu, Độ khó và nhận diện trích dẫn Kinh Thánh |

## 3. Knowledge Intelligence & RAG APIs (Phase 3)

| Endpoint | Method | Quyền yêu cầu | Mô tả |
|---|---|---|---|
| `/api/ai/documents` | `GET` / `PATCH` | `knowledge:view` / `knowledge:approve` | Liệt kê tài liệu trong phạm vi truy cập; phê duyệt (`APPROVE`), từ chối (`REJECT`) hoặc lưu trữ (`ARCHIVE`) tài liệu |
| `/api/ai/read-document` | `POST` | `knowledge:create` | Upload `multipart/form-data` (`.docx`, `.pdf`, `.txt`) hoặc JSON văn bản, tự động trích xuất text, tách chunk và lưu ở trạng thái **`PENDING`** |
| `/api/ai/bible-assistant` | `POST` | `ai:view` | Tra cứu Kinh Thánh & Giáo lý qua Hybrid RAG (chỉ tài liệu `APPROVED` trong scope); từ chối kết luận nếu thiếu nguồn |

## 4. Exam Intelligence APIs (Phase 4)

| Endpoint | Method | Quyền yêu cầu | Mô tả |
|---|---|---|---|
| `/api/ai/create-blueprint` | `POST` | `ai:create` + `blueprints:create` | Đề xuất ma trận cân đối 4 mức độ từ kho câu hỏi `APPROVED` (tùy chọn `save_as_draft: true`) |
| `/api/ai/build-exam` | `POST` | `ai:create` + `exams:create` | Tạo đề thi thông minh (1–4 mã đề) CHỈ từ câu hỏi `APPROVED`, kiểm tra cân bằng và khóa Snapshot bất biến |
| `/api/ai/create-variants` | `POST` | `ai:create` + `exams:create` | Sinh nhiều phiên bản đề A/B/C/D có kiểm tra tương đương tổng câu & tổng điểm |

## 5. Analytics & Learning Assistant APIs (Phase 5)

| Endpoint | Method | Quyền yêu cầu | Mô tả |
|---|---|---|---|
| `/api/ai/analyze-results` | `POST` | `ai:view` | Phân tích thực tế ngân hàng câu hỏi và thống kê điểm kiểm tra tổng hợp (không gửi PII) |
| `/api/ai/learning-assistant` | `POST` | `ai:view` | Tóm tắt bài học, tạo Flashcard, bộ câu hỏi ôn tập, gợi ý giảng dạy & Chat Copilot (chặn lộ đề chưa phát hành) |

## 6. Legacy Compatibility
- `POST /api/ai/assist` — Giữ nguyên hoạt động cho khung phân tích đề cương ở trang Báo cáo (`/reports`).

