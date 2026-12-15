# ARCHITECTURE REVIEW – CHURCH EXAM SYSTEM

## 1. Đánh giá Mô hình Kiến trúc (Hybrid MVC + Clean Architecture trên Next.js App Router)
- **Presentation / View (`src/app/`, `src/components/`):** Chỉ chịu trách nhiệm hiển thị, nhận tương tác và gọi API/Services. Không truy cập Google Sheets trực tiếp từ UI.
- **Controller (`src/app/api/**`):** Route Handlers mỏng (15–55 dòng), tiếp nhận request, gọi `getCurrentActor()`, ủy quyền cho Service và chuẩn hóa lỗi qua `handleApiError()`.
- **Application / Service Layer (`src/lib/services/`, `src/modules/*/application/`):** Điều phối RBAC, Validation (Zod), Business Logic, Repository và Audit Log.
- **Domain Layer (`src/types/domain.ts`, `src/shared/domain/`, `src/modules/*/domain/`):** Chứa Entities, Domain Errors, Strategy interfaces, Snapshot Factory và Matrix Evaluator — hoàn toàn độc lập với Next.js, React và Google Sheets.
- **Infrastructure Layer (`src/lib/db/`, `src/modules/exports/infrastructure/`, `src/shared/infrastructure/`):** Triển khai Google Sheets Adapter, Memory Adapter, DOCX/PDF generators và Async Mutex.

## 2. Đánh giá 5 Nguyên tắc SOLID
- **SRP:** Đạt tốt sau refactor (Export chia 4 lớp; Exam Generator tách Selection Strategy & Snapshot Factory).
- **OCP:** Đạt — bổ sung chế độ chọn câu mới hoặc định dạng xuất mới (`HTML`, `Markdown`, `ZIP`) chỉ cần thêm Strategy implementation mới vào Factory.
- **LSP:** Đạt — `GoogleSheetsStore` và `MemoryTableStore` tuân thủ chặt chẽ hợp đồng `ITableStore` (kể cả cấm xóa bảng `ActivityLogs`/`QuestionApprovals`).
- **ISP:** Đạt — tách rõ `IQuestionSelectionStrategy`, `IExamExportStrategy`, `ITableStore` theo từng trách nhiệm.
- **DIP:** Đạt — Business Logic chỉ phụ thuộc vào `ITableStore` và các Strategy/Factory abstractions, không phụ thuộc trực tiếp `googleapis`.

## 3. Bảo toàn Quy trình Phê duyệt QL-01
Toàn bộ 10 quy tắc QL-01 được bảo vệ ở tầng Backend & Domain và xác minh bằng 22 automated tests (chống tự duyệt, duyệt 2 cấp của Cha, versioning khi sửa câu đã duyệt, snapshot bất biến, cấm câu chưa duyệt vào đề).

