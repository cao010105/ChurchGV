# CODING STANDARDS – CHURCH EXAM SYSTEM

1. **TypeScript Strict Mode:** Cấm `any` không cần thiết; luôn khai báo kiểu rõ ràng tại ranh giới Module/API và dùng Zod validate mọi payload đầu vào.
2. **Kiểm tra quyền phía Server:** Mọi API Route & Service mutation bắt buộc gọi `assertPermission()` / `assertActiveActor()` trước khi đọc/ghi dữ liệu.
3. **Domain Error Hierarchy:** Dùng `AuthenticationError` (401), `AuthorizationError` (403), `NotFoundError` (404), `BusinessRuleError` (400) từ `src/shared/domain/errors.ts` thay vì throw string hoặc trộn mã lỗi.
4. **Không truy cập DB trực tiếp từ UI hoặc Service:** Mọi thao tác đọc/ghi phải đi qua `src/lib/db/*-repositories.ts`.
5. **Tránh N+1 Queries:** Khi tải danh sách có quan hệ cha-con, dùng `getMany()` (batch read) thay vì gọi `await repo.find...()` trong vòng lặp `for`.
6. **Không hardcode giá trị nghiệp vụ:** Đưa hằng số dùng chung vào `src/shared/constants/app-constants.ts` hoặc `SystemSettings`.
7. **Bảo toàn bất biến QL-01 & Snapshot:** Mọi thay đổi liên quan đến Câu hỏi, Phê duyệt và Đề thi bắt buộc chạy `npm test` (toàn bộ 22+ tests) trước khi commit.

