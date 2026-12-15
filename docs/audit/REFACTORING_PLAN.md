# REFACTORING PLAN – CHURCH EXAM SYSTEM

## 1. Thứ tự Thực hiện (An toàn, Từng bước, Không phá vỡ Nghiệp vụ)
1. **Đợt 1 – Core & Shared:** Chuẩn hóa phân cấp `AppError`, `APP_DEFAULTS`, `KeyedAsyncMutex` cho `GoogleSheetsStore`, cập nhật `handleApiError`. *(Hoàn thành)*
2. **Đợt 2 – Data Access & N+1 Optimization:** Thêm `loadAllExamsSnapshot()`, `examExportsRepo`, và hàm thuần `evaluateBlueprintMatrix()`. *(Hoàn thành)*
3. **Đợt 3 – Exam Domain & Export Strategy/Factory:** Tách `ExamSnapshotFactory`, `QuestionSelectionStrategyFactory`, `resolveExamHeaderConfig`, `DocxExportStrategy`, `PdfExportStrategy`, `ExamExportFactory`. *(Hoàn thành)*
4. **Đợt 4 – Facade Preservation & Regression Verification:** Giữ nguyên toàn bộ public function exports của `src/lib/services/*` để bảo toàn 100% API contracts và chạy toàn bộ `tsc --noEmit` + `vitest run`. *(Hoàn thành)*
5. **Đợt 5 (Tiếp theo – Giai đoạn 6 & UI Split):** Tách sub-components cho `question-form-modal.tsx` và triển khai Giai đoạn 6 (AI Guardrails, Báo cáo Excel, Sao lưu 29 bảng).

