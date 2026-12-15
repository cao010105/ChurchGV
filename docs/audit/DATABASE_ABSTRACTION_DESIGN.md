# DATABASE ABSTRACTION DESIGN – CHURCH EXAM SYSTEM

## 1. Kiến trúc 2 Tầng Data Access
1. **Low-level Storage Contract (`ITableStore` – `src/lib/db/store.ts`):**
   - Cung cấp 7 phép toán thống nhất: `getAll`, `getMany` (batch), `findById`, `insert`, `insertMany`, `updateById`, `deleteById`, `invalidateCache`.
   - Hai implementation hiện tại tuân thủ LSP 100%:
     - `GoogleSheetsStore` (`DB_PROVIDER=sheets`): dùng Service Account JWT, `valueInputOption: "RAW"` (chống formula injection), TTL cache 30s, exponential backoff retry cho lỗi 429/500/503, và `KeyedAsyncMutex` tuần tự hóa ghi theo từng tab.
     - `MemoryTableStore` (`DB_PROVIDER=memory`): lưu bộ nhớ hoặc file `.local-data/db.json` cho dev/test cô lập.
2. **Typed Domain Repositories (`src/lib/db/*-repositories.ts`):**
   - `usersRepo`, `rbacRepo`, `classesRepo`, `subjectsRepo`, `auditRepo`, `settingsRepo`
   - `questionsRepo`, `approvalsRepo`, `notificationsRepo`
   - `curriculumRepo`, `blueprintsRepo`
   - `examsRepo` (có `loadAllExamsSnapshot()` tránh N+1), `examExportsRepo`

## 2. Chuyển đổi sang PostgreSQL / Supabase
Khi hệ thống mở rộng:
1. Triển khai `PostgresTableStore implements ITableStore` (hoặc từng Repository dùng Drizzle/Prisma).
2. Đăng ký vào `getTableStore()` trong `src/lib/db/index.ts` theo `DB_PROVIDER=postgres`.
3. Toàn bộ Service, RBAC, QL-01, Exam Generator, Export và Tests không cần sửa đổi.

