# AI TEST REPORT — CHURCH GV (AI-AT-001 TO AI-AT-025)

> **Ngày chạy kiểm thử:** 2026-12-15  
> **Lệnh xác minh:** `npm.cmd run typecheck` (0 lỗi) & `npm.cmd test` (**14/14 file, 49/49 tests PASS**)

---

## 1. Bảng đối chiếu 25 Ca kiểm thử bắt buộc (AI-AT-001 → AI-AT-025)

| Mã Test | Nội dung kiểm thử | File test thực tế | Kết quả |
|---|---|---|---|
| `AI-AT-001` | Tạo câu hỏi theo Ngành (chặn sai Ngành → Lớp) | `tests/unit/phase2-ai-question-intelligence.test.ts` | **PASS** |
| `AI-AT-002` | Tạo câu hỏi theo Lớp & lưu bắt buộc trạng thái `DRAFT` | `tests/unit/phase2-ai-question-intelligence.test.ts` | **PASS** |
| `AI-AT-003` | Tạo câu hỏi theo tài liệu nguồn cung cấp | `tests/unit/phase2-ai-question-intelligence.test.ts` | **PASS** |
| `AI-AT-004` | Kiểm tra câu hỏi sai/thiếu đáp án → `FAIL` & lưu `AI_Reviews` | `tests/unit/phase2-ai-question-intelligence.test.ts` | **PASS** |
| `AI-AT-005` | Phát hiện câu hỏi trùng hoàn toàn (không tự xóa câu gốc) | `tests/unit/phase2-ai-question-intelligence.test.ts` | **PASS** |
| `AI-AT-006` | Phân loại tự động câu hỏi & nhận diện trích dẫn Kinh Thánh | `tests/unit/phase2-ai-question-intelligence.test.ts` | **PASS** |
| `AI-AT-007` | Tra cứu & trích dẫn Kinh Thánh từ tài liệu `APPROVED` | `tests/unit/phase3-ai-knowledge-rag.test.ts` | **PASS** |
| `AI-AT-008` | AI từ chối kết luận khi thiếu nguồn / tài liệu chưa duyệt | `tests/unit/phase3-ai-knowledge-rag.test.ts` | **PASS** |
| `AI-AT-009` | Đọc và trích xuất văn bản thực tế từ tệp PDF | `tests/unit/phase3-ai-knowledge-rag.test.ts` | **PASS** |
| `AI-AT-010` | Đọc và trích xuất văn bản thực tế từ tệp DOCX | `tests/unit/phase3-ai-knowledge-rag.test.ts` | **PASS** |
| `AI-AT-011` | AI đề xuất & tạo Ma trận cân đối từ kho `APPROVED` | `tests/unit/phase4-ai-exam-intelligence.test.ts` | **PASS** |
| `AI-AT-012` | Tạo đề thi CHỈ lấy câu `APPROVED` (loại `DRAFT`/`PENDING`) | `tests/unit/phase4-ai-exam-intelligence.test.ts` | **PASS** |
| `AI-AT-013` | Tạo 4 phiên bản đề (Đề A/B/C/D) cân bằng số câu & điểm | `tests/unit/phase4-ai-exam-intelligence.test.ts` | **PASS** |
| `AI-AT-014` | Snapshot đề thi bất biến khi sửa câu hỏi gốc | `tests/unit/phase4-ai-exam-intelligence.test.ts` | **PASS** |
| `AI-AT-015` | Chỉnh sửa câu đã duyệt tạo phiên bản v2 chờ duyệt lại | `tests/unit/phase4-ai-exam-intelligence.test.ts` | **PASS** |
| `AI-AT-016` | Không vượt quyền giáo viên / người xem / ngoài phạm vi lớp | `tests/unit/phase1-ai-core.test.ts` | **PASS** |
| `AI-AT-017` | Chặn AI tự phê duyệt QL-01 (0 trường hợp vượt qua) | `tests/unit/phase1-ai-core.test.ts` | **PASS** |
| `AI-AT-018` | Không cho phép xóa lịch sử `AI_Audit_Logs` (bất biến) | `tests/unit/phase1-ai-core.test.ts` | **PASS** |
| `AI-AT-019` | Chặn truy cập tài liệu ngoài `access_scope` (`ADMIN_ONLY`) | `tests/unit/phase3-ai-knowledge-rag.test.ts` | **PASS** |
| `AI-AT-020` | Chặn Prompt Injection & tự động ẩn API key khỏi log | `tests/unit/phase1-ai-core.test.ts` | **PASS** |
| `AI-AT-021` | Ghi nhận đầy đủ AI Audit Log (`SUCCESS`/`BLOCKED`/`FAILED`) | `tests/unit/phase1-ai-core.test.ts` | **PASS** |
| `AI-AT-022` | Quản lý chi phí & chặn khi vượt hạn mức ngày/người dùng | `tests/unit/phase1-ai-core.test.ts` | **PASS** |
| `AI-AT-023` | Xử lý Timeout an toàn và đánh dấu Job `FAILED` | `tests/unit/phase1-ai-core.test.ts` | **PASS** |
| `AI-AT-024` | Retry có giới hạn khi lỗi tạm thời & tái sử dụng Idempotency | `tests/unit/phase1-ai-core.test.ts` | **PASS** |
| `AI-AT-025` | Regression test toàn bộ hệ thống cũ (30/30 tests lõi) | Toàn bộ 9 test files cũ + 5 test files AI mới | **PASS** |

## 2. Tổng kết
- **Tổng số test files:** 14/14 PASS.
- **Tổng số test cases:** 49/49 PASS.
- **Lỗi TypeScript:** 0.
- **Số trường hợp AI tự phê duyệt QL-01:** 0.

