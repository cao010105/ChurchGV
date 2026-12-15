# DESIGN SYSTEM – CHURCH EXAM SYSTEM

## Triết lý Thiết kế
**MODERN PROFESSIONAL SAAS DASHBOARD:** Tối giản, sắc nét, khoảng trắng hợp lý, phân cấp rõ ràng (tinh thần Linear / Notion / Stripe / Vercel Dashboard) — phục vụ cả người dùng trẻ và giáo lý viên ít kinh nghiệm công nghệ.

## Kiến trúc Design Tokens (`src/app/globals.css`)
- **Theme:** Light Mode mặc định + Dark Mode (`.dark`) chuyển đổi 1 chạm qua `ThemeToggle` (`light` / `dark` / `system`, lưu `localStorage`).
- **Radius:** `--radius-sm: 6px`, `--radius-md: 10px`, `--radius-lg: 14px`.
- **Shadows:** `--shadow-card` nhẹ cho Card, `--shadow-elevated` cho Modal/Login.
- **Motion:** 150ms cho hover/focus, 200ms cho sidebar collapse; hỗ trợ `prefers-reduced-motion: reduce`.
- **Anti-Overflow:** `html, body { overflow-x: clip; }` kết hợp `min-w-0` trên các flex/grid container và `overflow-x-auto` trên bảng dữ liệu.

