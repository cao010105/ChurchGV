# CHANGELOG – CHURCH EXAM SYSTEM

## [v0.5.1 – Architecture Refactor & Optimization]
### Added
- Phân cấp Domain Errors (`AppError`, `AuthenticationError`, `AuthorizationError`, `NotFoundError`, `BusinessRuleError`) tại `src/shared/domain/errors.ts`.
- `APP_DEFAULTS` & `IMMUTABLE_SHEETS` tại `src/shared/constants/app-constants.ts`.
- `KeyedAsyncMutex` tại `src/shared/infrastructure/async-mutex.ts` để tuần tự hóa ghi đồng thời trên Google Sheets.
- Strategy + Factory Pattern cho Exam Selection (`src/modules/exams/domain/selection-strategy.ts`), `ExamSnapshotFactory` (`snapshot-factory.ts`), `resolveExamHeaderConfig` (`exam-header.ts`).
- Strategy + Factory Pattern cho Document Export (`DocxExportStrategy`, `PdfExportStrategy`, `ExamExportFactory`).
- `examsRepo.loadAllExamsSnapshot()` và `examExportsRepo.recordExport()`.
- Bộ 10 tài liệu kiểm toán & kiến trúc trong `docs/audit/`.

### Changed
- Tối ưu `listExamsForActor`, `getExamDetailForActor`, `listBlueprintsWithDetails` loại bỏ hoàn toàn N+1 queries.
- Rút gọn `exam-export-service.ts` từ 721 dòng xuống ~85 dòng nhờ tách Strategy/Factory.
- Rút gọn `exam-generator-service.ts` từ 537 dòng xuống ~280 dòng với class `ExamGeneratorService`.
- Thống nhất `resolveExamHeaderConfig` trong `exam-editor-split.tsx` và `print/page.tsx`.

### Verified
- `tsc --noEmit`: 0 errors.
- `vitest run`: 22/22 tests passed (0 regressions).

## [v0.1.0 – v0.5.0]
- Hoàn thiện Giai đoạn 1 (Nền tảng, Auth.js Google OAuth, RBAC, 29 bảng Sheets, Ngành→Lớp, Môn học), Giai đoạn 2 (9 loại câu hỏi, Import Excel, Versioning, QL-01 Approval Center), Giai đoạn 3 (Chương trình học, Đề cương, Ma trận), Giai đoạn 4 (Exam Generator AUTO/MANUAL/HYBRID, Nhiều mã đề, Snapshot), Giai đoạn 5 (Exam Editor 2 cột, Exam Validator, DOCX/PDF/Print A4).

