# DATABASE RELATIONSHIP REPORT – DEPARTMENT & CLASS

## 1. Cấu trúc Quan hệ Hiện tại (Bảo toàn 100% Schema 29 Bảng)
- Bảng `Classes` lưu cả 2 cấp mà không phá vỡ dữ liệu hay ID cũ:
  - **Ngành (`Department`):** `node_type = "SECTOR"`, `parent_id = ""`, `id` ổn định (VD: `cls_sector_chien`, `cls_sector_au`, `cls_sector_thieu`, `cls_sector_nghia`, `cls_sector_hiep`).
  - **Lớp (`Class`):** `node_type = "CLASS"`, `parent_id = <department.id>` (ánh xạ thành `departmentId` qua `ClassItemDTO` ở tầng Application).
- Tuyệt đối không suy luận quan hệ bằng tên Ngành hoặc ghép/tách chuỗi mã `code`. Mọi truy vấn và kiểm tra đều dùng khóa liên kết ID (`parent_id === department.id`).

## 2. Kiểm tra Toàn vẹn Dữ liệu Cũ
- `departmentClassService.auditIntegrity()` kiểm tra an toàn (read-only) 3 tiêu chí:
  1. `orphanClasses`: Lớp thiếu `parent_id`.
  2. `invalidParentClasses`: Lớp có `parent_id` không trỏ tới một `SECTOR` hợp lệ.
  3. `duplicateCodes`: Mã trùng lặp.
- Kết quả trên dữ liệu khởi tạo & bộ test: **0 lớp mồ côi, 0 tham chiếu lỗi, 0 mã trùng (`healthy: true`)**.

