# ACCESSIBILITY REPORT – CHURCH EXAM SYSTEM (WCAG 2.2 AA)

## Các Tiêu chuẩn Đã Áp dụng
1. **Keyboard Navigation & Focus Visible:** Toàn bộ phần tử tương tác (`button`, `a`, `input`, `select`, `textarea`) có vòng `focus-visible` màu Royal Blue (`2px solid var(--color-primary)`, `outline-offset: 2px`).
2. **Semantic HTML & ARIA:** Sử dụng `<main>`, `<header>`, `<aside>`, `<nav aria-label="...">`, `<article>`, `role="alert"` cho thông báo lỗi, và `aria-label` + `title` cho mọi icon-only button (Collapse Sidebar, Theme Toggle, Profile, Close Modal).
3. **Không chỉ dùng màu biểu thị trạng thái:** Mọi trạng thái QL-01 đều hiển thị nhãn tiếng Việt rõ ràng (*Bản nháp*, *Chờ phê duyệt*, *Đã phê duyệt*, *Cần chỉnh sửa*, *Đã từ chối*, *Đã lưu trữ*) kèm icon ở các bảng kiểm tra.
4. **Reduced Motion:** Tôn trọng `@media (prefers-reduced-motion: reduce)` trong `globals.css`.
5. **Contrast Ratio:** Bảng màu Light Mode (`#182230` trên `#FFFFFF`, `#3157C8` trên `#FFFFFF`) và Dark Mode (`#F1F5F9` trên `#111827`) đảm bảo độ tương phản cao dễ đọc lâu dài.

