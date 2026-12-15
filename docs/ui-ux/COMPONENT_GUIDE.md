# COMPONENT GUIDE – CHURCH EXAM SYSTEM

## Thư viện Component Dùng Chung (`src/components/ui/`)
1. **`Button` (`button.tsx`):** 5 biến thể (`default`, `secondary`, `outline`, `ghost`, `destructive`) + 4 kích thước (`default`, `sm`, `lg`, `icon`), transition 150ms, focus ring chuẩn.
2. **`Card` (`card.tsx`):** `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent` dùng chung `--color-surface` & `--radius-lg`.
3. **`Badge` (`badge.tsx`):** 7 biến thể trạng thái (`default`, `navy`, `success`, `warning`, `orange`, `danger`, `muted`).
4. **`Input` (`input.tsx`):** Chiều cao 40px, focus ring Royal Blue, hỗ trợ Dark Mode.
5. **`PageHeader` (`page-header.tsx`):** Tiêu đề trang, mô tả và cụm nút hành động bên phải tự động wrap trên mobile.
6. **`StatCard` (`stat-card.tsx`):** Thẻ KPI đồng nhất với 5 tone màu ngữ nghĩa (`primary`, `success`, `warning`, `danger`, `neutral`).
7. **`EmptyState` (`empty-state.tsx`):** Trạng thái rỗng chuẩn gồm icon, tiêu đề, mô tả và nút hành động.
8. **`ThemeToggle` (`theme-toggle.tsx`):** Chuyển đổi 3 chế độ `Light / Dark / System` lưu vào `localStorage`.

## Business Components
- `DashboardShell`, `QuestionBankManager`, `QuestionFormModal`, `BulkImportPanel`, `ApprovalCenter`, `CurriculumManager`, `BlueprintsManager`, `ExamCreatorWizard`, `ExamEditorSplit`, `ExamListView`, `ReportsDashboard`.

