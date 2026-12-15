# TEST REPORT – CHURCH EXAM SYSTEM

- **Thời điểm chạy:** Sau hoàn tất Refactoring Master Prompt 02
- **TypeScript Type Check (`npm run typecheck`):** **PASSED (0 lỗi)**
- **Unit & Integration Test Suite (`npm test` – Vitest):** **PASSED – 6/6 files, 22/22 test cases**

| Bộ kiểm thử | Số test | Kết quả | Nghiệp vụ đã xác minh |
|---|---:|---|---|
| `phase1-rbac-and-core.test.ts` | 7 | PASS | 29 bảng schema, Google Login không tự cấp Admin, chặn tài khoản khóa, RBAC + Data Scope, chống tự duyệt, phân cấp Ngành → Lớp, bảo vệ Super Admin cuối cùng |
| `phase2-questions-and-ql01.test.ts` | 5 | PASS | Câu mới không vào ngân hàng chính thức, duyệt 2 cấp của Cha cho Giáo lý, duyệt 1 cấp cho GENERAL, bắt buộc lý do Reject/Revision, Versioning giữ bản cũ, Import Excel phát hiện lỗi/trùng & không tự duyệt |
| `phase3-curriculum-and-blueprints.test.ts` | 2 | PASS | CRUD Năm học/Học kỳ/Bài học/Chủ đề, Ma trận chỉ tính câu APPROVED, chặn xác nhận khi thiếu câu hoặc lệch tổng điểm |
| `phase4-exam-generator.test.ts` | 2 | PASS | Chặn câu chưa duyệt ở MANUAL/AUTO/HYBRID, báo thiếu chính xác, sinh 3 mã đề 001/002/003 đảo câu & phương án khớp đáp án 100%, Snapshot bất biến khi sửa ngân hàng |
| `phase5-editor-validator-export.test.ts` | 3 | PASS | Exam Validator bắt lỗi nội dung/điểm, lưu & khóa đề chặn sửa tiếp, xuất DOCX (header `PK`) & PDF (header `%PDF-`), chặn Viewer xuất file |
| `architecture-refactor.test.ts` | 3 | PASS | Phân cấp `AppError`, tuần tự hóa ghi `KeyedAsyncMutex`, `QuestionSelectionStrategyFactory` & `ExamExportFactory` |

