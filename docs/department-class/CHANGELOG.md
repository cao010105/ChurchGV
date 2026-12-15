# CHANGELOG – HIERARCHICAL SELECTION: NGÀNH → LỚP

## [v1.1.0 – Department → Class Standardization]
### Added
- `src/modules/classes/application/department-class-service.ts`: `DepartmentClassService` với `listActiveDepartments`, `listActiveClassesByDepartment`, `assertValidDepartmentClass` (`CLASS_DOES_NOT_BELONG_TO_DEPARTMENT`) và `auditIntegrity`.
- `src/components/shared/department-class-selector.tsx`: Component dùng chung `<DepartmentClassSelector />` hỗ trợ cả `mode="form"` và `mode="filter"`, loading/empty/error states và chống race condition.
- `tests/unit/department-class-hierarchy.test.ts`: Bộ test tự động kiểm chứng toàn bộ quy tắc Ngành → Lớp.
- Bộ 5 báo cáo chuẩn hóa tại `docs/department-class/`.

### Changed
- `src/app/api/classes/route.ts`: Hỗ trợ `?type=departments` và `?departmentId=...`.
- `src/app/api/questions/route.ts` & `src/lib/services/question-service.ts`: Hỗ trợ lọc theo `department_id` và xác thực Ngành → Lớp khi tạo/sửa câu hỏi.
- `src/lib/services/curriculum-service.ts`, `blueprint-service.ts`, `exam-generator-service.ts`: Bắt buộc xác thực `assertValidDepartmentClass()` ở backend.
- Chuẩn hóa UI trên 6 màn hình: `curriculum-manager.tsx`, `question-form-modal.tsx`, `question-bank-manager.tsx`, `approval-center.tsx`, `blueprints-manager.tsx`, `exam-creator-wizard.tsx`.

