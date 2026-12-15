# DEVELOPER GUIDE – CHURCH EXAM SYSTEM

## 1. Cấu trúc Thư mục Chính
- `src/app/` — Next.js App Router (Pages & thin API Controllers).
- `src/components/` — UI Components (shadcn/ui primitives + Feature Views).
- `src/modules/` — Clean Architecture modules theo nghiệp vụ (`exams/`, `exports/`), tách rõ `domain/`, `application/`, `infrastructure/`.
- `src/shared/` — Domain Errors, App Constants, Infrastructure utilities (`KeyedAsyncMutex`).
- `src/lib/` — Services facade, RBAC Engine, Zod Validators, Repositories & Google Sheets/Memory Stores.
- `tests/unit/` — Bộ kiểm thử tự động Vitest.

## 2. Hướng dẫn Mở rộng Thường gặp
- **Thêm định dạng xuất mới (VD: HTML / Markdown):**
  1. Tạo class mới triển khai `IExamExportStrategy` trong `src/modules/exports/infrastructure/`.
  2. Đăng ký vào `ExamExportFactory` — không sửa `DocumentExportService` hay `DocxExportStrategy`.
- **Thêm chế độ chọn câu hỏi mới:**
  1. Tạo class triển khai `IQuestionSelectionStrategy` trong `src/modules/exams/domain/selection-strategy.ts`.
  2. Thêm case vào `QuestionSelectionStrategyFactory.create()`.
- **Chuyển từ Google Sheets sang PostgreSQL/Supabase:**
  1. Triển khai `PostgresTableStore implements ITableStore`.
  2. Cấu hình `DB_PROVIDER=postgres` trong `src/lib/db/index.ts`.

## 3. Lệnh Phát triển & Kiểm thử
```bash
npm run dev         # Chạy máy chủ phát triển (localhost:3000)
npm run typecheck   # Kiểm tra TypeScript strict
npm test            # Chạy toàn bộ 22 unit/integration tests
npm run build       # Build kiểm chứng production
npm run sheets:init # Khởi tạo 29 tabs trên Google Sheets
```

