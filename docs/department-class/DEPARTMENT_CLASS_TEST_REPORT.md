# DEPARTMENT → CLASS TEST REPORT

- **TypeScript Strict (`npm run typecheck`):** PASSED (0 lỗi).
- **Automated Test Suite (`npm test` – Vitest):** **8/8 test files, 28/28 test cases PASSED** (bao gồm 3 test suite mới trong `tests/unit/department-class-hierarchy.test.ts` + toàn bộ 25 test hồi quy GĐ1–GĐ6 & QL-01).

## Ma trận Kiểm thử theo 9 Kịch bản Bắt buộc
| Test | Kịch bản | Kết quả |
|---|---|---|
| Test 1 | Chưa chọn Ngành thì dropdown Lớp bị vô hiệu hóa & hiện *"Vui lòng chọn ngành trước"* | **PASS** (`DepartmentClassSelector`) |
| Test 2 | Chọn Ngành Chiên → chỉ trả về `Chiên Con 1`, `Chiên Con 2` | **PASS** (Unit + API) |
| Test 3 | Chọn Ngành Ấu → chỉ trả về `Ấu 1`, `Ấu 2` | **PASS** (Unit + API) |
| Test 4 | Chọn Chiên + Chiên Con 1 rồi đổi sang Ấu → xóa `classId` cũ & xóa danh sách lớp cũ ngay lập tức | **PASS** (`handleDeptChange` + `AbortController`) |
| Test 5 | Gửi request `department_id=Chiên` + `class_id=Ấu 1` | **PASS** (Backend từ chối với `CLASS_DOES_NOT_BELONG_TO_DEPARTMENT` trên Lesson, Question, Blueprint, Exam) |
| Test 6 | Ngành chưa có lớp → trả về `[]`, vô hiệu hóa dropdown & hiện thông báo liên hệ Admin | **PASS** (Unit + UI) |
| Test 7 | Chỉnh sửa dữ liệu cũ có sẵn `classId` → tự suy ra `departmentId` cha rồi chọn đúng Lớp | **PASS** (`QuestionFormModal` & `DepartmentClassSelector`) |
| Test 8 | Ngân hàng câu hỏi, Phê duyệt QL-01 & Tạo đề thi cô lập chặt theo Ngành → Lớp | **PASS** (Unit test xác minh không lấy nhầm câu Ấu 1 vào đề Chiên Con 1) |
| Test 9 | Responsive 320px–1440px | **PASS** (`grid gap-3 sm:grid-cols-2`, `min-w-0`, không tràn ngang) |

