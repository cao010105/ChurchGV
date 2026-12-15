# UI/UX AUDIT REPORT – CHURCH EXAM SYSTEM

## 1. Đánh giá Trước Nâng cấp
- Màu chủ đạo dùng hardcode `#1e3a5f` rải rác ở nhiều component thay vì tập trung vào CSS Design Tokens.
- Sidebar chưa có nút thu gọn (collapse) và Topbar chưa có Breadcrumb điều hướng ngữ cảnh.
- Chưa có Dark Mode & Theme Toggle (Light / Dark / System).
- Trạng thái `REVISION_REQUIRED` dùng chung màu `warning` (vàng) với `PENDING` thay vì màu Cam (`orange`) riêng biệt.
- Trang Tạo đề thi gom toàn bộ cấu hình vào 1 trang dài thay vì Wizard nhiều bước có Step Indicator & Summary panel.

## 2. Kết quả Nâng cấp Đã Thực Hiện
- Chuyển toàn bộ bảng màu, radius, shadow sang Design Tokens tập trung trong `src/app/globals.css` (Royal Blue `#3157C8`, nền `#F7F8FC`, surface `#FFFFFF`, border `#E5E7EB`, Dark Mode `.dark`).
- Tải font `Be Vietnam Pro` + `Inter` qua `next/font/google` hỗ trợ tiếng Việt sắc nét.
- Xây dựng bộ Component chuẩn (`PageHeader`, `StatCard`, `EmptyState`, `ThemeToggle`, `Button`, `Card`, `Badge`, `Input`).
- Nâng cấp `DashboardShell` (Collapsible Sidebar 260px ↔ 76px lưu `localStorage`, Breadcrumb Topbar, Mobile Drawer, `max-w-[1400px]` container, `overflow-x: clip`).
- Nâng cấp Dashboard với lời chào theo thời gian, 6 `StatCard` thực (không dùng % giả), Quick Actions theo quyền và Audit Timeline.
- Nâng cấp `ExamCreatorWizard` thành Wizard 4 bước có Step Indicator, validation từng bước và bảng tóm tắt cố định bên phải trên desktop.

