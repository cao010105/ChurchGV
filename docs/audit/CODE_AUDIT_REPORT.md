# CODE AUDIT REPORT – CHURCH EXAM SYSTEM

## 1. Phạm vi Kiểm toán
- Toàn bộ mã nguồn `src/` (App Router pages, API routes, Domain/Application Services, Repositories, Validators, UI Components) và `tests/` (6 bộ test Vitest, 22 test cases).
- Kiểm tra TypeScript strict (`tsc --noEmit`), phát hiện `any` (0 sử dụng `any` không cần thiết trong toàn codebase), phát hiện N+1 queries, trùng lặp logic, SRP/OCP violations, và an toàn ghi đồng thời Google Sheets.

## 2. Các Vấn đề Phát hiện & Kết quả Xử lý

| # | Mức độ | Vấn đề phát hiện | Trạng thái | Giải pháp đã áp dụng |
|---|---|---|---|---|
| 1 | **HIGH** | N+1 queries trong `listExamsForActor`, `getExamDetailForActor` và `listBlueprintsWithDetails` (nguy cơ chạm giới hạn 60 req/phút của Google Sheets) | **Đã sửa** | Thêm `examsRepo.loadAllExamsSnapshot()` (1 `batchGet` duy nhất) và hàm thuần `evaluateBlueprintMatrix()` cho batch load. |
| 2 | **HIGH** | `exam-export-service.ts` dài 721 dòng, gộp DOCX + PDF + Persistence + Audit trong 1 file (vi phạm SRP & OCP) | **Đã sửa** | Tách thành `IExamExportStrategy`, `DocxExportStrategy`, `PdfExportStrategy`, `ExamExportFactory` và `DocumentExportService` (~85 dòng). |
| 3 | **HIGH** | `exam-generator-service.ts` dài 537 dòng, gộp 3 thuật toán chọn câu (`AUTO`/`MANUAL`/`HYBRID`) và logic tạo Snapshot/Shuffle | **Đã sửa** | Tách `QuestionSelectionStrategyFactory`, `ManualQuestionSelectionStrategy`, `MatrixBasedSelectionStrategy` và `ExamSnapshotFactory`. |
| 4 | **MEDIUM** | Ghi trực tiếp `getTableStore().insert("ExamExports", ...)` trong Service thay vì qua Repository | **Đã sửa** | Thêm `examExportsRepo.recordExport()` trong `exam-repositories.ts`. |
| 5 | **MEDIUM** | Ghi đồng thời `updateById` / `deleteById` trên cùng 1 Google Sheet tab có nguy cơ lệch row-index trong cùng process | **Đã sửa** | Thêm `KeyedAsyncMutex` tuần tự hóa ghi theo từng tab trong `GoogleSheetsStore`. |
| 6 | **MEDIUM** | Lạm dụng `AuthorizationError` cho lỗi 404/400 nghiệp vụ | **Đã sửa** | Xây dựng phân cấp OOP `AppError` → `AuthenticationError`, `AuthorizationError`, `NotFoundError`, `BusinessRuleError`. |
| 7 | **LOW** | Trùng lặp 4 lần logic fallback `header_config_json` & magic strings | **Đã sửa** | Tập trung vào `resolveExamHeaderConfig()` và `APP_DEFAULTS`. |
| 8 | **MEDIUM** | Một số UI Component form lớn (`question-form-modal.tsx` 696 dòng, `curriculum-manager.tsx` 619 dòng) | **Ghi nhận nợ kỹ thuật** | Chưa tách để tránh xáo trộn UI đang chạy ổn định; đã lên kế hoạch tách sub-components ở đợt sau. |

