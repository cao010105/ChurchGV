# RESPONSIVE GUIDE – CHURCH EXAM SYSTEM

## Breakpoints Hỗ trợ (Tailwind v4)
- **Mobile (`320px – 639px`):** Layout 1 cột (`grid-cols-1`), Sidebar ẩn chuyển thành Mobile Drawer (`max-w-[85vw]`), Topbar gọn chỉ giữ menu + tiêu đề + ThemeToggle + Profile/SignOut, bảng dữ liệu bọc trong `overflow-x-auto`.
- **Tablet (`640px – 1023px`):** KPI StatCards chia 2–3 cột (`sm:grid-cols-2 lg:grid-cols-3`), Form chia 2 cột, Wizard giữ dạng dọc rõ ràng.
- **Desktop (`1024px – 1440px+`):** Sidebar cố định có thể thu gọn `260px ↔ 76px`, nội dung chính căn giữa `max-w-[1400px]`, Exam Editor chia 2 cột `5/7`, Exam Wizard chia `8/4` với Summary sticky bên phải, Approval Center chia `5/7`.

## Quy tắc Chống Tràn & Chồng Lấn
- `html, body { overflow-x: clip; }`
- Mọi flex child chứa text đều có `min-w-0` và `truncate` / `line-clamp-2` để ngăn text tràn khỏi card hoặc đè lên icon/button.
- Modal có `max-h-[90vh]`–`max-h-[92vh]` kết hợp `overflow-y-auto` nội bộ để không vượt khỏi viewport.

