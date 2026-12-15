# AI IMPLEMENTATION REPORT — PHASE 1 (AI CORE ENGINE)

> **Hệ thống:** CHURCH GV – AI Exam Bank  
> **Giai đoạn hoàn thành:** Phase 1 – AI Core Engine  
> **Ngày hoàn thành:** 2026-12-15  
> **Trạng thái:** Đạt chuẩn nghiệm thu (Typecheck 0 lỗi, 38/38 tests PASS)

---

## 1. Chức năng đã hoàn thành ở Phase 1
1. **AI Core Engine (`src/modules/ai-core/`):**
   - **AI Orchestrator** (`AiCoreOrchestrator`): Trung tâm điều phối duy nhất qua 8 bước chuẩn hóa (RBAC & Scope → QL-01 Approval Guard → Prompt Injection Guard → Idempotency → Cost/Quota → 5-layer Prompt Assembly → Retry & Timeout → Lưu kết quả + Usage + Immutable AI Audit Log).
   - **Provider-independent Manager** (`AiProviderManager`): Giao diện `ILlmProvider` tách biệt hoàn toàn khỏi nhà cung cấp, hỗ trợ `GeminiCoreProvider` (gọi REST Gemini với `systemInstruction`, `AbortSignal.timeout`, đọc `usageMetadata` thực tế) và `LocalFallbackCoreProvider` khi chưa cấu hình khóa API.
   - **QL-01 Approval Guard & Permission Guard** (`guards.ts`): Khóa cứng bằng code backend 10 hành động bị cấm (`APPROVE_QUESTION`, `REJECT_QUESTION`, `CHANGE_APPROVAL_STATUS`, `BYPASS_APPROVAL`, `MODIFY_APPROVED_VERSION`, …); ép mọi câu hỏi AI tạo phải ở trạng thái `DRAFT`; công tắc tắt khẩn cấp `ENABLE_AI_CENTER`.
   - **Prompt Injection Guard & Secret Redaction**: Chặn các mẫu tiêm lệnh tiếng Anh/tiếng Việt, bọc dữ liệu người dùng/tài liệu trong `<UNTRUSTED_DATA>`, và xóa tự động API key/secret trước khi ghi log.
   - **Prompt Manager** (`AiPromptManager`): Quản lý phiên bản prompt (`DRAFT`/`ACTIVE`/`ARCHIVED`), tạo phiên bản mới, kích hoạt & khôi phục phiên bản cũ (rollback), lắp ráp 5 tầng tách biệt.
   - **Cost & Quota Manager** (`AiCostManager`): Ước tính chi phí theo bảng giá Gemini thực tế, kiểm tra giới hạn ngày/tháng/người dùng theo múi giờ Việt Nam (`Asia/Ho_Chi_Minh`).
2. **Trung tâm AI (`/ai-center`):**
   - Giao diện Modern SaaS tiếng Việt 100%, responsive desktop & mobile, gồm 4 tab hoạt động thật: **Tổng quan & 8 Trợ lý AI**, **Cấu hình & Hạn mức**, **Quản lý Chỉ thị (Prompt)**, và **Nhật ký & Chi phí AI** (phân trang 10 dòng/trang).

## 2. Danh sách file đã tạo mới
- `docs/ai/AI_INTEGRATION_AUDIT.md`
- `docs/ai/AI_IMPLEMENTATION_REPORT.md`
- `docs/ai/AI_CHANGELOG.md`
- `src/modules/ai-core/domain/types.ts`
- `src/modules/ai-core/domain/guards.ts`
- `src/modules/ai-core/infrastructure/ai-repositories.ts`
- `src/modules/ai-core/infrastructure/provider-manager.ts`
- `src/modules/ai-core/application/cost-manager.ts`
- `src/modules/ai-core/application/prompt-manager.ts`
- `src/modules/ai-core/application/orchestrator.ts`
- `src/app/api/ai/dashboard/route.ts`
- `src/app/api/ai/config/route.ts`
- `src/app/api/ai/prompts/route.ts`
- `src/app/api/ai/jobs/[id]/route.ts`
- `src/app/api/ai/usage/route.ts`
- `src/app/api/ai/audit-logs/route.ts`
- `src/app/api/ai/feedback/route.ts`
- `src/app/(dashboard)/ai-center/page.tsx`
- `src/components/ai-center/ai-center-shell.tsx`
- `tests/unit/phase1-ai-core.test.ts`

## 3. Danh sách file đã chỉnh sửa
- `src/types/domain.ts` (thêm module `"ai" | "knowledge"`)
- `src/lib/db/schema.ts` (bổ sung 12 bảng `AI_*` vào cuối `SHEET_NAMES` & `SHEET_HEADERS`)
- `src/shared/constants/app-constants.ts` (thêm `AI_Audit_Logs` vào `IMMUTABLE_SHEETS`)
- `src/lib/db/seed-data.ts` (thêm quyền AI/Knowledge + `SEED_AI_CONFIGS` + `SEED_AI_PROMPTS`)
- `src/lib/db/memory-store.ts` (seed `AI_Configs`/`AI_Prompts` + bảo vệ `IMMUTABLE_SHEETS`)
- `scripts/init-sheets.ts` (tự động tạo thêm 12 tab `AI_*` và bổ sung quyền mới an toàn, không ảnh hưởng 29 tab cũ)
- `src/lib/navigation.ts` & `src/components/layout/dashboard-shell.tsx` (thêm menu **Trung tâm AI**)
- `tests/unit/phase1-rbac-and-core.test.ts` & `tests/unit/phase6-ai-reports-backup.test.ts` (cập nhật tổng số bảng 29 → 41)

## 4. Thay đổi Database & Hướng dẫn Migration
- Thêm 12 bảng không phá vỡ cấu trúc cũ: `AI_Configs`, `AI_Prompts`, `AI_Jobs`, `AI_Results`, `AI_Reviews`, `AI_Usage_Logs`, `AI_Audit_Logs` (bất biến), `AI_Documents`, `AI_Document_Versions`, `AI_Document_Chunks`, `AI_Feedback`, `AI_Conversations`.
- **Lệnh đồng bộ lên Google Sheets thật:** Chạy `npm.cmd run sheets:init` (chỉ tạo các tab chưa có và bổ sung các dòng quyền mới, giữ nguyên 100% dữ liệu 29 tab cũ).

## 5. API đã triển khai
- `GET /api/ai/dashboard` — Tổng quan AI Center, thống kê tác vụ, token, chi phí & 8 Agents.
- `GET / PATCH /api/ai/config` — Xem/cập nhật provider, model, hạn mức chi phí & bật/tắt Agent (chỉ `ai:manage`).
- `GET / POST / PATCH /api/ai/prompts` — Xem, tạo phiên bản và kích hoạt/rollback prompt (chỉ `ai:manage`).
- `GET /api/ai/jobs/[id]` — Tra cứu tiến độ và kết quả tác vụ AI (chỉ chủ sở hữu hoặc Admin).
- `GET /api/ai/usage` — Thống kê token và chi phí theo ngày/tháng/Agent (`ai:view_audit`).
- `GET /api/ai/audit-logs` — Nhật ký hoạt động AI bất biến (`ai:view_audit`).
- `GET / POST /api/ai/feedback` — Gửi và xem phản hồi chất lượng AI.

## 6. Kết quả kiểm thử (Phase 1 + Hồi quy toàn hệ thống)
- `npm.cmd run typecheck`: **PASS (0 lỗi)**.
- `npm.cmd test`: **10/10 file, 38/38 tests PASS**:
  - `AI-AT-016` (RBAC & Data Scope): **PASS**
  - `AI-AT-017` (Chặn AI tự phê duyệt QL-01): **PASS**
  - `AI-AT-018` (Bất biến `AI_Audit_Logs`): **PASS**
  - `AI-AT-020` (Chống Prompt Injection & redact API key): **PASS**
  - `AI-AT-021` (Ghi AI Audit Log đầy đủ): **PASS**
  - `AI-AT-022` (Cost & Daily Quota Manager): **PASS**
  - `AI-AT-023` (Xử lý Timeout): **PASS**
  - `AI-AT-024` (Retry có giới hạn & Idempotency): **PASS**
  - 30 bài test hồi quy toàn hệ thống cũ: **PASS 100%**.

## 7. Hướng dẫn cấu hình & Rollback
- **Bật Gemini AI thật:** Thêm `GOOGLE_GENERATIVE_AI_API_KEY="AIza..."` vào `.env.local` và Vercel Environment Variables (chỉ biến server, không có tiền tố `NEXT_PUBLIC_`).
- **Rollback khẩn cấp (0 giây downtime):** Đặt `ENABLE_AI_CENTER="false"` trên Vercel để vô hiệu hóa toàn bộ AI Center mà không ảnh hưởng bất kỳ tính năng nào của ngân hàng câu hỏi hay đề thi.

## 8. Đề xuất Phase tiếp theo
- **Phase 2 – Question Intelligence (ĐÃ HOÀN THÀNH – 2026-12-15):**
  - **Agent 01 (`AiQuestionCreatorAgent`)**: `src/modules/ai-core/agents/question-creator-agent.ts` — tạo câu hỏi theo Ngành → Lớp (ràng buộc `DepartmentClassService`), Môn, Bài học, Chủ đề, tài liệu nguồn; hỗ trợ tạo lại và lưu bản nháp **bắt buộc ở trạng thái `DRAFT`** (`submit_immediately: false`).
  - **Agent 02 (`AiQuestionReviewerAgent`)**: `src/modules/ai-core/agents/question-reviewer-agent.ts` — chấm 8 tiêu chí có điểm số + giải thích, gán trạng thái AI độc lập (`PASS`/`WARNING`/`FAIL`/`NEEDS_HUMAN_REVIEW`), lưu lịch sử vào bảng `AI_Reviews` (`aiReviewsRepo`).
  - **Agent 03 (`AiDuplicateClassifierAgent`)**: `src/modules/ai-core/agents/duplicate-classifier-agent.ts` — phát hiện trùng khớp (`EXACT_DUPLICATE`/`HIGH_SIMILARITY`/`RELATED_QUESTION`/`NO_SIGNIFICANT_MATCH`) không tự xóa câu hỏi, và tự động phân loại Ngành/Lớp/Môn/Chủ đề/Độ khó/Trích dẫn Kinh Thánh.
  - **4 REST APIs mới**: `POST /api/ai/generate-questions`, `POST /api/ai/review-question`, `POST /api/ai/detect-duplicates`, `POST /api/ai/classify-question`.
  - **Giao diện mới**: Tab **Soạn & Kiểm tra Câu hỏi AI** (`src/components/ai-center/question-intelligence-panel.tsx`) ngay trong `/ai-center`, dùng `<DepartmentClassSelector />` chuẩn Ngành → Lớp.
  - **Kiểm thử Phase 2 (`tests/unit/phase2-ai-question-intelligence.test.ts`)**: `AI-AT-001`..`AI-AT-006` **PASS 100%** (tổng toàn hệ thống: **11/11 file, 42/42 tests PASS**, `typecheck` **0 lỗi**).
- **Phase 3 – Knowledge Intelligence (RAG) (ĐÃ HOÀN THÀNH – 2026-12-15):**
  - **Church Knowledge Base** (`src/modules/ai-core/knowledge/knowledge-repositories.ts`): Quản lý tài liệu (`AI_Documents`), phiên bản (`AI_Document_Versions`), và đoạn trích (`AI_Document_Chunks`) với quy tắc tài liệu mới luôn bắt đầu ở trạng thái `PENDING`.
  - **Document Parser** (`src/modules/ai-core/knowledge/document-parser.ts`): Trích xuất văn bản thực tế từ `.docx` (OOXML ZIP + `zlib`), `.pdf` (text streams + FlateDecode), `.txt`/`.md`, nhận diện tiêu đề, bài học & trích dẫn Kinh Thánh, tự động tách đoạn và tạo từ khóa tiếng Việt.
  - **Agent 05 (`AiDocumentReaderAgent`)**: Tải lên, đọc, kiểm tra kích thước ≤ 10MB, cảnh báo trùng tên, quy trình duyệt/từ chối/lưu trữ theo quyền `knowledge:approve` / `knowledge:reject`.
  - **Hybrid RAG Engine (`HybridRagEngine`)**: Lọc cứng chỉ lấy tài liệu `APPROVED` trong đúng `access_scope` (`ALL`, `CLASS`, `ADMIN_ONLY`) của người dùng.
  - **Agent 04 (`AiBibleKnowledgeAgent`)**: Tra cứu Kinh Thánh & Giáo lý có trích dẫn nguồn bắt buộc; **từ chối kết luận khi thiếu căn cứ** (`insufficientEvidence: true`) và gắn cảnh báo thẩm quyền của Cha với nội dung thần học/giáo lý.
  - **3 REST APIs mới**: `GET/PATCH /api/ai/documents`, `POST /api/ai/read-document`, `POST /api/ai/bible-assistant`.
  - **Giao diện mới**: Tab **Kho Tri thức & Kinh Thánh AI** (`src/components/ai-center/knowledge-rag-panel.tsx`) trong `/ai-center`.
  - **Kiểm thử Phase 3 (`tests/unit/phase3-ai-knowledge-rag.test.ts`)**: `AI-AT-007`..`AI-AT-010`, `AI-AT-019` **PASS 100%** (tổng toàn hệ thống: **12/12 file, 45/45 tests PASS**, `typecheck` **0 lỗi**).
- **Phase 4 – Exam Intelligence (ĐÃ HOÀN THÀNH – 2026-12-15):**
  - **Agent 06 (`AiExamBuilderAgent`)**: `src/modules/ai-core/agents/exam-builder-agent.ts` — đề xuất ma trận cân đối 4 mức độ nhận thức dựa trên đúng kho câu hỏi `APPROVED` theo Ngành → Lớp → Môn (tùy chọn lưu thành Ma trận nháp), sinh nhiều phiên bản đề thi (1–4 mã đề: **Đề A / B / C / D**) thông qua `ExamGeneratorService`, kiểm tra tương đương số câu/tổng điểm và bảo toàn tuyệt đối Snapshot bất biến.
  - **3 REST APIs mới**: `POST /api/ai/create-blueprint`, `POST /api/ai/build-exam`, `POST /api/ai/create-variants`.
  - **Giao diện mới**: Tab **Xây dựng Đề thi AI** (`src/components/ai-center/exam-builder-panel.tsx`) trong `/ai-center`, kèm nút mở thẳng **Trình biên tập & Xuất Word/PDF**.
  - **Kiểm thử Phase 4 (`tests/unit/phase4-ai-exam-intelligence.test.ts`)**: `AI-AT-011`..`AI-AT-015` **PASS 100%** (tổng toàn hệ thống: **13/13 file, 47/47 tests PASS**, `typecheck` **0 lỗi**).
- **Phase 5 – Analytics & Learning (ĐÃ HOÀN THÀNH – 2026-12-15):**
  - **Agent 07 (`AiAnalyticsAgent`)**: `src/modules/ai-core/agents/analytics-agent.ts` — phân tích số liệu thực tế ngân hàng câu hỏi (tỷ lệ duyệt, chủ đề thiếu câu, phân bố độ khó, lớp) và thống kê điểm kiểm tra tổng hợp (không gửi PII học sinh, không phán xét cá nhân).
  - **Agent 08 (`AiLearningAssistantAgent`)**: `src/modules/ai-core/agents/learning-assistant-agent.ts` — tóm tắt bài học, tạo thẻ ghi nhớ (Flashcard), câu hỏi ôn tập, gợi ý phương pháp giảng dạy và Hội thoại AI Copilot; tích hợp lớp chặn cứng `AI_RESTRICTED_EXAM_ACCESS` chống tiết lộ đề thi chưa phát hành.
  - **2 REST APIs mới**: `POST /api/ai/analyze-results`, `POST /api/ai/learning-assistant` (kết hợp `POST /api/ai/feedback` từ Phase 1).
  - **Giao diện mới**: Tab **Phân tích & Giảng dạy AI** (`src/components/ai-center/analytics-learning-panel.tsx`) gồm Phân tích ngân hàng & chi phí từng Trợ lý, Trợ lý giảng dạy kèm Phản hồi giáo viên, và Hội thoại AI Copilot. Đủ **8/8 Trợ lý AI sẵn sàng sử dụng**.
  - **Kiểm thử Phase 5 (`tests/unit/phase5-ai-analytics-learning.test.ts`)**: **PASS 100%** (tổng toàn hệ thống: **14/14 file, 49/49 tests PASS**, `typecheck` **0 lỗi**).
- **Phase 6 cuối cùng – Production Hardening & Documentation:** Kiểm thử bảo mật/hồi quy tổng thể (`AI-AT-025`), hoàn thiện bộ tài liệu (`AI_API_DOCUMENTATION.md`, `AI_DATABASE_SCHEMA.md`, `AI_SECURITY_REPORT.md`, `AI_TEST_REPORT.md`, `AI_DEPLOYMENT_GUIDE.md`), đồng bộ Google Sheets (`sheets:init`) & deploy lên Vercel Production.

