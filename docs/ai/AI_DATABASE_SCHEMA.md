# AI DATABASE SCHEMA — CHURCH GV (41 TABLES)

> **Single Source of Truth:** `src/lib/db/schema.ts`  
> **Providers hỗ trợ:** `GoogleSheetsStore` (Production) & `MemoryTableStore` (Dev/Test), sẵn sàng chuyển PostgreSQL/Supabase qua `ITableStore`.

---

## 1. Nguyên tắc mở rộng không phá vỡ
- Toàn bộ **29 bảng lõi** (`Users`..`SystemSettings`) được **giữ nguyên 100% tên bảng và thứ tự cột**.
- **12 bảng AI mới** được nối vào cuối `SHEET_NAMES` (tổng cộng **41 bảng**).
- Bảng **`AI_Audit_Logs`** được thêm vào `IMMUTABLE_SHEETS` cùng `ActivityLogs` và `QuestionApprovals` — cấm xóa/ghi đè ở tầng Store.

## 2. Chi tiết 12 bảng AI mới

| # | Bảng | Khóa chính & cột chính | Mục đích |
|---|---|---|---|
| 30 | `AI_Configs` | `id`, `key`, `value_json`, `category`, `description`, `updated_at`, `updated_by` | Cấu hình provider, model, hạn mức chi phí ngày/tháng, bật/tắt 8 Agents |
| 31 | `AI_Prompts` | `id`, `agent_code`, `version`, `name`, `system_instruction`, `agent_instruction`, `status`, `test_notes` | Quản lý phiên bản prompt (`DRAFT`/`ACTIVE`/`ARCHIVED`) & rollback |
| 32 | `AI_Jobs` | `id`, `idempotency_key`, `agent_code`, `task_type`, `user_id`, `status`, `progress`, `retry_count`, `error_message` | Theo dõi tác vụ AI, retry có giới hạn và chống trùng idempotency |
| 33 | `AI_Results` | `id`, `job_id`, `agent_code`, `result_json`, `citations_json`, `validation_passed` | Lưu kết quả đầu ra có cấu trúc và danh sách nguồn trích dẫn |
| 34 | `AI_Reviews` | `id`, `question_id`, `question_version_id`, `job_id`, `ai_status`, `scores_json`, `issues_json`, `suggestions_json` | Báo cáo chấm 8 tiêu chí của Agent 02 (tách biệt hoàn toàn QL-01) |
| 35 | `AI_Usage_Logs` | `id`, `job_id`, `user_id`, `agent_code`, `provider`, `model`, `input_tokens`, `output_tokens`, `estimated_cost_usd`, `latency_ms` | Theo dõi token & chi phí thực tế theo ngày/tháng/người dùng/Agent |
| 36 | `AI_Audit_Logs` | `id`, `job_id`, `user_id`, `user_email`, `agent_code`, `action`, `status`, `sources_json`, `write_action`, `error_message` | Nhật ký AI bất biến (append-only, tự động xóa API key trước khi ghi) |
| 37 | `AI_Documents` | `id`, `title`, `doc_type`, `category`, `current_version_id`, `approval_status`, `access_scope`, `class_id`, `source_info` | Tài liệu Kho Tri thức Hội Thánh (`PENDING` mặc định; chỉ `APPROVED` vào RAG) |
| 38 | `AI_Document_Versions` | `id`, `document_id`, `version_number`, `file_name`, `mime_type`, `file_size_bytes`, `summary`, `chunk_count` | Lịch sử phiên bản tài liệu |
| 39 | `AI_Document_Chunks` | `id`, `document_id`, `version_id`, `chunk_index`, `chapter_or_lesson`, `page_ref`, `scripture_refs`, `content_text`, `keywords` | Các đoạn văn bản đã tách kèm trích dẫn Kinh Thánh phục vụ Hybrid RAG |
| 40 | `AI_Feedback` | `id`, `job_id`, `agent_code`, `rating`, `comment`, `user_id`, `user_email` | Phản hồi giáo viên về chất lượng AI (không tự sửa tri thức chính thức) |
| 41 | `AI_Conversations` | `id`, `user_id`, `agent_code`, `title`, `messages_json` | Lịch sử hội thoại AI Copilot |

## 3. Lệnh Migration an toàn trên Google Sheets
Chạy lệnh idempotent:
```powershell
npm.cmd run sheets:init
```
Lệnh chỉ tạo các tab chưa có (`AI_Configs`..`AI_Conversations`), nạp cấu hình/prompt mặc định cho tab trống, và bổ sung các dòng `Permissions` / `RolePermissions` mới cho module `ai` và `knowledge` mà không chạm vào 29 tab cũ.

