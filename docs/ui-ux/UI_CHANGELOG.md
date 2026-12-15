# UI CHANGELOG – CHURCH EXAM SYSTEM

## [v1.0.0 – Professional SaaS Design System]
### Added
- Hệ thống Design Tokens tập trung (Light & Dark Mode) tại `src/app/globals.css`.
- Font `Be Vietnam Pro` & `Inter` qua `next/font/google` tại `src/app/layout.tsx`.
- Các component mới: `PageHeader`, `StatCard`, `EmptyState`, `ThemeToggle` (`src/components/ui/`).
- Biến thể màu `orange` riêng cho trạng thái `REVISION_REQUIRED` trong `Badge` và `question-labels.ts`.
- Collapsible Sidebar (`260px ↔ 76px`, nhớ trạng thái `localStorage`) và Breadcrumb Topbar trong `DashboardShell`.
- Exam Creator Wizard 4 bước có Step Indicator + Summary sidebar cố định bên phải.
- Bộ 9 tài liệu UI/UX Design System tại `docs/ui-ux/`.

### Changed
- Nâng cấp `LoginPage` với Royal Blue `#3157C8`, surface tokens và Dark Mode.
- Nâng cấp `DashboardOverviewPage` với lời chào theo thời gian, 6 KPI `StatCard` thực, Quick Actions theo quyền và Audit Timeline.
- Cập nhật `Button`, `Card`, `Badge`, `Input` sử dụng 100% Design Tokens thay vì mã màu cứng.

