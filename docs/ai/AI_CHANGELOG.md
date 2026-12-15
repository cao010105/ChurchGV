# AI CHANGELOG — CHURCH GV

## [Phase 6] - 2026-12-15 — Production Hardening, Documentation & Deployment
### Added
- Hoàn thiện bộ tài liệu chuẩn: `AI_API_DOCUMENTATION.md`, `AI_DATABASE_SCHEMA.md`, `AI_SECURITY_REPORT.md`, `AI_TEST_REPORT.md`, `AI_DEPLOYMENT_GUIDE.md`.
- Xác minh toàn bộ 25 ca kiểm thử bắt buộc `AI-AT-001`..`AI-AT-025` + 30 bài test hồi quy hệ thống lõi (**14/14 files, 49/49 tests PASS**, `typecheck` **0 lỗi**).
- Sẵn sàng đồng bộ 12 bảng AI lên Google Sheets (`npm.cmd run sheets:init`) và deploy lên Vercel Production (`https://church-gv.vercel.app`).

## [Phase 5] - 2026-12-15 — Analytics, Learning Assistant & Chat Copilot (Agents 07 & 08)
### Added
- **Agent 07 (`AiAnalyticsAgent`)**: Phân tích thực tế ngân hàng câu hỏi, chủ đề thiếu câu và thống kê điểm kiểm tra tổng hợp.
- **Agent 08 (`AiLearningAssistantAgent`)**: Tóm tắt bài học, tạo Flashcard, bộ câu hỏi ôn tập, gợi ý phương pháp giảng dạy & Hội thoại AI Copilot, tích hợp lớp chặn tiết lộ đề thi chưa phát hành.
- 2 REST APIs mới: `/api/ai/analyze-results`, `/api/ai/learning-assistant`.
- Giao diện `AnalyticsLearningPanel` (Phân tích & Chi phí AI theo Agent, Trợ lý Giảng dạy + Phản hồi giáo viên, Hội thoại AI Copilot) trong `/ai-center`.
- Đủ **8/8 Trợ lý AI** ở trạng thái sẵn sàng sử dụng.
- Bộ test `tests/unit/phase5-ai-analytics-learning.test.ts`.

## [Phase 4] - 2026-12-15 — Exam Intelligence (Agent 06: AI Exam Builder)
### Added
- **Agent 06 (`AiExamBuilderAgent`)**: Đề xuất ma trận đề thi cân đối 4 mức độ từ kho câu hỏi `APPROVED` (tùy chọn lưu Ma trận nháp), tạo đề thi nhiều mã đề (Đề A/B/C/D) chỉ dùng câu `APPROVED` và kiểm tra tương đương + bất biến Snapshot.
- 3 REST APIs mới: `/api/ai/create-blueprint`, `/api/ai/build-exam`, `/api/ai/create-variants`.
- Giao diện tương tác `ExamBuilderPanel` trong **Trung tâm AI** (`/ai-center`).
- Bộ test `tests/unit/phase4-ai-exam-intelligence.test.ts` (`AI-AT-011`..`AI-AT-015`).

## [Phase 3] - 2026-12-15 — Knowledge Intelligence (Church Knowledge Base, RAG, Agents 04 & 05)
### Added
- **Church Knowledge Base**: `knowledge-repositories.ts` (`AI_Documents`, `AI_Document_Versions`, `AI_Document_Chunks`) + quy trình duyệt tài liệu (`PENDING` → `APPROVED`/`REJECTED`/`ARCHIVED`).
- **Document Parser**: Trích xuất văn bản thực tế từ `.docx`, `.pdf`, `.txt`, tự động nhận diện trích dẫn Kinh Thánh và tách đoạn chuẩn hóa tiếng Việt.
- **Hybrid RAG Engine**: Truy hồi có kiểm tra quyền `access_scope` (`ALL`, `CLASS`, `ADMIN_ONLY`) và chỉ lấy tài liệu `APPROVED`.
- **Agent 05 (`AiDocumentReaderAgent`)** & **Agent 04 (`AiBibleKnowledgeAgent`)** chống hallucination (từ chối kết luận khi thiếu căn cứ duyệt).
- 3 REST APIs mới: `/api/ai/documents`, `/api/ai/read-document`, `/api/ai/bible-assistant`.
- Giao diện tương tác `KnowledgeRagPanel` trong **Trung tâm AI** (`/ai-center`).
- Bộ test `tests/unit/phase3-ai-knowledge-rag.test.ts` (`AI-AT-007`..`AI-AT-010`, `AI-AT-019`).

## [Phase 2] - 2026-12-15 — Question Intelligence (Agents 01, 02, 03)
### Added
- **Agent 01 (`AiQuestionCreatorAgent`)**: Tạo câu hỏi theo Ngành → Lớp → Môn → Bài học → Chủ đề & tài liệu nguồn, tạo lại bộ mới, và lưu vào Ngân hàng câu hỏi bắt buộc ở trạng thái `DRAFT` (bảo toàn 100% QL-01).
- **Agent 02 (`AiQuestionReviewerAgent`)**: Đánh giá câu hỏi theo 8 tiêu chí có giải thích, gán trạng thái AI độc lập (`PASS`/`WARNING`/`FAIL`/`NEEDS_HUMAN_REVIEW`) và lưu báo cáo vào bảng `AI_Reviews`.
- **Agent 03 (`AiDuplicateClassifierAgent`)**: Phát hiện trùng lặp (`EXACT_DUPLICATE`/`HIGH_SIMILARITY`/`RELATED_QUESTION`) không tự xóa câu hỏi, và tự động phân loại Ngành/Lớp/Môn/Chủ đề/Độ khó/Trích dẫn Kinh Thánh.
- 4 REST API mới: `/api/ai/generate-questions`, `/api/ai/review-question`, `/api/ai/detect-duplicates`, `/api/ai/classify-question`.
- Giao diện tương tác `QuestionIntelligencePanel` trong **Trung tâm AI** (`/ai-center`).
- Bộ test `tests/unit/phase2-ai-question-intelligence.test.ts` (`AI-AT-001`..`AI-AT-006`).

## [Phase 1] - 2026-12-15 — AI Core Engine
### Added
- Bổ sung 12 bảng `AI_*` vào schema Google Sheets & MemoryStore (nâng tổng số bảng từ 29 lên 41 bảng, giữ nguyên 100% 29 bảng cũ).
- Bảo vệ bảng `AI_Audit_Logs` ở chế độ bất biến (`IMMUTABLE_SHEETS`).
- Bổ sung phân quyền RBAC cho 2 module `"ai"` và `"knowledge"` vào `Permissions` và `RolePermissions`.
- Xây dựng lõi `src/modules/ai-core/` gồm: `AiCoreOrchestrator`, `AiProviderManager` (`GeminiCoreProvider` + `LocalFallbackCoreProvider`), `AiApprovalGuard`, `AiPermissionGuard`, `PromptInjectionGuard`, `AiCostManager`, `AiPromptManager`, và `ai-repositories.ts`.
- Xây dựng 7 REST API routes dưới `/api/ai/*` (`dashboard`, `config`, `prompts`, `jobs/[id]`, `usage`, `audit-logs`, `feedback`).
- Xây dựng giao diện **Trung tâm AI** (`/ai-center`) gồm 4 tab: Tổng quan & 8 Trợ lý AI, Cấu hình & Hạn mức, Quản lý Chỉ thị (Prompt), và Nhật ký & Chi phí AI.
- Thêm bộ test tự động `tests/unit/phase1-ai-core.test.ts` bao phủ `AI-AT-016`..`AI-AT-024`.

## [Phase 0] - 2026-12-15 — System Audit
### Added
- Hoàn tất báo cáo kiểm toán `docs/ai/AI_INTEGRATION_AUDIT.md`.

