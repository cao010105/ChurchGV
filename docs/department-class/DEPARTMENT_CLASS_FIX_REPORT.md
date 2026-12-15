# DEPARTMENT → CLASS FIX REPORT

## 1. Chuẩn hóa Backend (Domain & Application Layer)
- Tạo **`DepartmentClassService`** tại `src/modules/classes/application/department-class-service.ts`:
  - `listActiveDepartments(actor)`: chỉ trả về các Ngành (`node_type === "SECTOR"`, `status === "ACTIVE"`) trong phạm vi quyền.
  - `listActiveClassesByDepartment(actor, departmentId)`: chỉ trả về các Lớp (`node_type === "CLASS"`, `status === "ACTIVE"`) có `parent_id === departmentId`.
  - `assertValidDepartmentClass(actor, { departmentId, classId })`: từ chối mọi request gửi lệch Ngành–Lớp bằng mã lỗi chuẩn **`CLASS_DOES_NOT_BELONG_TO_DEPARTMENT`** (HTTP 400).
  - `auditIntegrity()`: quét lớp mồ côi (`orphanClasses`), lớp trỏ sai ngành (`invalidParentClasses`) và mã trùng (`duplicateCodes`) mà không tự ý xóa dữ liệu.
- Mở rộng **`GET /api/classes`** (`src/app/api/classes/route.ts`) hỗ trợ `?type=departments` và `?departmentId=<id>`.
- Áp dụng `assertValidDepartmentClass()` vào toàn bộ các điểm ghi dữ liệu: `createLesson`, `createQuestion`, `editQuestion`, `createBlueprint`, `generateExam`.
- Mở rộng **`GET /api/questions`** hỗ trợ lọc đồng thời theo `department_id` và `class_id`.

## 2. Chuẩn hóa Frontend (Reusable Component)
- Tạo component dùng chung **`DepartmentClassSelector`** tại `src/components/shared/department-class-selector.tsx`:
  - Dropdown **Chọn ngành** → mới mở khóa dropdown **Chọn lớp** (trước đó vô hiệu hóa kèm thông báo *"Vui lòng chọn ngành trước"*).
  - Khi đổi Ngành: xóa ngay `classId` cũ & danh sách lớp cũ, gọi `GET /api/classes?departmentId=...` (dùng `AbortController` + request sequence counter chống race condition).
  - Khi Ngành chưa có lớp: vô hiệu hóa dropdown Lớp và hiển thị đúng thông báo: *"Ngành này hiện chưa có lớp. Vui lòng liên hệ Admin để tạo lớp."*
  - Hỗ trợ chế độ chỉnh sửa dữ liệu cũ: tự động suy ra `departmentId` từ `class.parent_id`.
- Đã tích hợp `<DepartmentClassSelector />` vào toàn bộ 6 màn hình: **Thêm Bài học**, **Thêm/Sửa Câu hỏi**, **Bộ lọc Ngân hàng câu hỏi / Câu hỏi của tôi**, **Bộ lọc Approval Center QL-01**, **Ma trận Đề thi**, và **Tạo Đề thi Wizard**.

