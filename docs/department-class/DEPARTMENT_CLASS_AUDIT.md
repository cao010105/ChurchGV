# DEPARTMENT → CLASS HIERARCHY AUDIT REPORT

## 1. Các Module & Màn hình Đã Kiểm toán

| # | Module / Màn hình | File | Hiện trạng trước khi sửa | Cần chuẩn hóa? |
|---|---|---|---|---|
| 1 | Thêm Bài học mới | `src/components/curriculum/curriculum-manager.tsx` | 1 dropdown phẳng trộn cả Ngành (`SECTOR`) và Lớp (`CLASS`) | **CÓ** |
| 2 | Thêm / Sửa Câu hỏi | `src/components/questions/question-form-modal.tsx` | 1 dropdown phẳng trộn cả Ngành và Lớp | **CÓ** |
| 3 | Ngân hàng Câu hỏi & Câu của tôi (Bộ lọc) | `src/components/questions/question-bank-manager.tsx` | 1 dropdown lọc phẳng, chưa lọc phân cấp Ngành → Lớp | **CÓ** |
| 4 | Trung tâm Phê duyệt QL-01 | `src/components/approvals/approval-center.tsx` | Chưa có bộ lọc phân cấp Ngành → Lớp | **CÓ** |
| 5 | Ma trận Đề thi | `src/components/blueprints/blueprints-manager.tsx` | 1 dropdown phẳng trộn Ngành và Lớp | **CÓ** |
| 6 | Tạo Đề thi Wizard | `src/components/exams/exam-creator-wizard.tsx` | 1 dropdown phẳng, đổi lớp không reset câu chọn sẵn/ma trận | **CÓ** |
| 7 | Quản lý Ngành & Lớp | `src/components/classes/classes-manager.tsx` | Đã phân cấp đúng (tạo Lớp bắt buộc chọn Ngành cha) | Đạt |
| 8 | Quản lý Môn học | `src/components/subjects/subjects-manager.tsx` | Gán đa lớp cho 1 môn học (đã phân biệt `[Ngành]` vs Lớp) | Đạt |
| 9 | Backend APIs (Lessons, Questions, Blueprints, Exams) | `src/lib/services/*.ts` | Chưa kiểm tra `classId` có thực sự thuộc `departmentId` hay không | **CÓ (CRITICAL)** |

