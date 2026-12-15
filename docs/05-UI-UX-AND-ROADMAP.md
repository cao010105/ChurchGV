# THIẾT KẾ GIAO DIỆN (UI/UX) & LỘ TRÌNH TRIỂN KHAI 6 GIAI ĐOẠN
## Hệ thống Ngân hàng Câu hỏi & Tạo Đề thi Nhà thờ (CHURCH EXAM SYSTEM)

---

## 1. Triết lý & Hệ thống Thiết kế Giao diện (Design System)

### 1.1. Phong cách trực quan
- **Định hướng:** Trang nhã, học thuật, sạch sẽ, mang tính quản trị chuyên nghiệp (giống Linear / Notion / hệ thống giáo dục hiện đại) — không màu mè, không dùng bố cục landing page quảng cáo.
- **Bảng màu đề xuất:**
  - Nền chính: Trắng tinh (`#FFFFFF`) & Xám ấm rất nhẹ (`#F8FAFC`) tạo khoảng trắng dễ đọc lâu dài.
  - Màu chủ đạo (Primary): Xanh Navy trang trọng (`#1E3A5F` / Slate-900) kết hợp điểm nhấn Vàng đồng nhẹ (`#B45309` / Amber-700) phù hợp bản sắc giáo dục nhà thờ.
  - Màu trạng thái QL-01 rõ ràng, nhất quán:
    - `DRAFT`: Xám (`slate`)
    - `PENDING`: Vàng hổ phách (`amber`) — kèm badge `Bước 1/2` hoặc `Chờ Cha duyệt`
    - `APPROVED`: Xanh lục (`emerald`)
    - `REVISION_REQUIRED`: Cam (`orange`)
    - `REJECTED`: Đỏ (`rose`)
    - `ARCHIVED`: Xám đậm (`zinc`)
- **Typography:**
  - Giao diện quản trị: `Inter` / `Be Vietnam Pro` (hỗ trợ dấu tiếng Việt cực kỳ sắc nét).
  - Bản xem trước đề thi & Xuất DOCX/PDF: `Times New Roman` / `Noto Serif` (cấu hình được trong `ExamTemplates`).

### 1.2. Cấu trúc Điều hướng (Sidebar 15 mục theo Quyền)

Sidebar bên trái tự động ẩn các mục người dùng không có quyền truy cập, gom nhóm trực quan:

| Nhóm | Mục Sidebar | Đường dẫn | Quyền tối thiểu để hiển thị |
|---|---|---|---|
| **Chung** | 1. Tổng quan | `/` | `dashboard:view` (Mọi tài khoản ACTIVE) |
| **Câu hỏi & QL-01** | 2. Ngân hàng câu hỏi | `/questions` | `questions:view` |
| | 3. Câu hỏi của tôi | `/my-questions` | `questions:create` |
| | 4. Phê duyệt câu hỏi (Approval Center) | `/approvals` | `approvals:approve` hoặc `approvals:view` (kèm badge số lượng chờ duyệt) |
| **Chương trình** | 5. Lớp học | `/classes` | `classes:view` |
| | 6. Môn học | `/subjects` | `subjects:view` |
| | 7. Chương trình học | `/curriculum` | `curriculum:view` |
| **Đề thi** | 8. Đề cương | `/outlines` | `blueprints:view` |
| | 9. Ma trận đề thi | `/blueprints` | `blueprints:view` |
| | 10. Tạo đề thi | `/exams/create` | `exams:create` |
| | 11. Quản lý đề thi | `/exams` | `exams:view` |
| **Quản trị** | 12. Báo cáo | `/reports` | `reports:view` |
| | 13. Nhật ký hệ thống | `/audit-logs` | `audit:view_audit` |
| | 14. Quản trị | `/admin` | `users:manage` hoặc `users:view` |
| | 15. Cài đặt | `/settings` | `settings:view` / `settings:manage` |

### 1.3. Thiết kế các Màn hình Trọng yếu

1. **Approval Center (`/approvals`) — Tối ưu cho cả Desktop & Mobile:**
   - 4 thẻ thống kê đầu trang: Chờ duyệt | Đã duyệt | Cần chỉnh sửa | Từ chối.
   - Bộ lọc nhanh: Ngành/Lớp, Môn học, Chủ đề, Người tạo, Bước duyệt (Tất cả / Chờ Cha duyệt Bước 2).
   - Khi chọn câu hỏi: Mở Drawer/Panel chi tiết hiển thị đầy đủ nội dung, đáp án, giải thích, nguồn tham khảo, so sánh phiên bản cũ/mới (Diff Viewer nếu là bản chỉnh sửa), nhận xét AI (nếu chạy), và 3 nút hành động rõ ràng: **Phê duyệt**, **Yêu cầu chỉnh sửa** (bắt buộc nhập lý do), **Từ chối** (bắt buộc nhập lý do).
2. **Exam Editor 2 Cột (`/exams/[id]/editor`) — Ưu tiên Desktop:**
   - **Cột trái (45%):** Cấu trúc đề thi, thông tin tiêu đề/học sinh, kéo thả đổi thứ tự câu, chỉnh điểm, thêm/bớt câu từ ngân hàng `APPROVED`, chuyển đổi giữa các mã đề (`001`, `002`, `003`), bảng kết quả **Exam Validator** (đỏ = lỗi chặn xuất, vàng = cảnh báo định dạng).
   - **Cột phải (55%):** Bản xem trước trang giấy **A4 tỷ lệ thật** (hiển thị logo, header, footer, lề, số trang, phân trang trực quan).
3. **Trải nghiệm sử dụng (UX Standards):**
   - Skeleton loading states, Empty states có nút hành động gợi ý, Error boundaries có nút thử lại.
   - Toast thông báo rõ ràng; AlertDialog xác nhận cho mọi thao tác quan trọng (Từ chối, Lưu trữ, Khóa tài khoản, Khóa đề thi).
   - Autosave bản nháp (localStorage + draft API) cho form soạn câu hỏi và Exam Editor; cảnh báo `beforeunload` khi rời trang có dữ liệu chưa lưu.

---

## 2. Lộ trình Triển khai 6 Giai đoạn (Kèm Tiêu chí Gate-Check)

Tuyệt đối **không chuyển sang giai đoạn tiếp theo** khi các chức năng cốt lõi và bộ kiểm thử của giai đoạn hiện tại chưa đạt.

### Giai đoạn 1 – Nền tảng, Xác thực, RBAC & Danh mục Cốt lõi
- **Phạm vi:**
  - Khởi tạo dự án Next.js (App Router, TypeScript strict), Tailwind CSS, shadcn/ui, cấu trúc 8 lớp.
  - Kết nối Google Sheets API (`GoogleSheetsClient` + cache + retry + chống formula injection) + script tự khởi tạo 29 tabs & seed dữ liệu mặc định (6 Roles, Permissions, 5 Ngành, ApprovalPolicies, SystemSettings).
  - Trang Đăng nhập Google OAuth + Chính sách/Điều khoản + Màn hình chờ cấp quyền (`PENDING`).
  - Layout Dashboard với Sidebar động theo quyền + Hồ sơ cá nhân.
  - Quản trị tài khoản (`Users`, `UserRoles`, `UserScopes`, khóa/mở khóa, không tự cấp Admin).
  - CRUD Ngành/Lớp (`Classes`) và Môn học (`Subjects`).
  - Hệ thống `AuditLogger` cơ bản + file `.env.example` + hướng dẫn cấu hình Google OAuth & Google Sheets & Vercel.
- **Gate-Check (Kiểm thử bắt buộc):** Unit/Integration tests cho Authentication (đăng nhập thành công, tài khoản `PENDING`/`SUSPENDED` bị chặn) và Authorization (RBAC + Data Scope, chặn gọi API trái phép).

### Giai đoạn 2 – Ngân hàng Câu hỏi & Quy trình Phê duyệt QL-01
- **Phạm vi:**
  - CRUD câu hỏi hỗ trợ đầy đủ **9 loại câu hỏi** & 4 mức độ khó, xem trước câu hỏi, upload hình ảnh (Google Drive adapter).
  - Tìm kiếm, lọc đa tiêu chí, sắp xếp, phân trang; trang *Câu hỏi của tôi*.
  - Nhập hàng loạt từ Excel/CSV (tải file mẫu, xem trước, báo lỗi từng dòng, phát hiện trùng lặp, sửa lỗi trực tiếp, gửi hàng loạt vào `PENDING`).
  - Phiên bản câu hỏi (`QuestionVersions`): sửa câu đã duyệt tạo phiên bản mới chờ duyệt, giữ nguyên bản cũ.
  - **Approval Center** & **QL-01 Engine**: duyệt 1 cấp & duyệt 2 cấp của Cha cho Giáo lý/Kinh Thánh/Thần học, chống tự duyệt, bắt buộc lý do khi từ chối/yêu cầu sửa, thông báo in-app.
  - Trang Nhật ký hệ thống (`ActivityLogs`) & Nhật ký phê duyệt (`QuestionApprovals`).
- **Gate-Check:** Unit/Integration tests toàn bộ máy trạng thái QL-01, chống tự duyệt, duyệt 2 cấp của Cha, bảo toàn bản cũ khi sửa câu đã duyệt, import Excel không tự duyệt.

### Giai đoạn 3 – Chương trình học, Đề cương & Ma trận Đề thi
- **Phạm vi:**
  - Quản lý Năm học (`SchoolYears`), Học kỳ (`Terms`, phân công giáo viên), Bài học (`Lessons`), Chủ đề (`Topics`) có liên kết chặt với câu hỏi.
  - Quản lý Đề cương ôn tập (`Outlines`).
  - Trình tạo & kiểm tra **Ma trận đề thi** (`ExamBlueprints`, `ExamBlueprintItems`): tự động đối chiếu số lượng câu hỏi `APPROVED` hiện có trong ngân hàng, cảnh báo chủ đề/mức độ thiếu câu, chặn xác nhận ma trận lỗi.
- **Gate-Check:** Tests kiểm tra logic validate ma trận (tổng câu, tổng điểm, tỷ lệ, phát hiện thiếu câu đã duyệt theo từng ô ma trận).

### Giai đoạn 4 – Bộ máy Tạo Đề thi, Nhiều Mã đề & Snapshot
- **Phạm vi:**
  - Wizard cấu hình đề thi (15 phút, Giữa kỳ, Cuối kỳ, Tùy chỉnh) với 3 chế độ chọn câu: **Tự động**, **Thủ công**, **Kết hợp**.
  - Bộ máy tạo đề: chỉ lấy `APPROVED`, kiểm tra phạm vi, ưu tiên câu ít dùng, báo thiếu chính xác từng chủ đề/mức độ/loại (tuyệt đối không tự lấy ngoài ma trận hay dùng AI bù thiếu).
  - Sinh **nhiều mã đề** (`001`, `002`, `003`...): đảo câu & đảo phương án, tự động cập nhật đáp án đúng tương ứng.
  - Lưu **Snapshot bất biến** (`ExamVersions`, `ExamQuestions`) & Quản lý danh sách đề thi.
- **Gate-Check:** Tests xác minh đề thi không bao giờ chứa câu chưa duyệt, khớp 100% ma trận & tổng điểm, đáp án đúng sau khi đảo mã đề, sửa câu ở ngân hàng không làm thay đổi đề đã lưu.

### Giai đoạn 5 – Biên tập Đề thi, Kiểm tra & Xuất File / In ấn
- **Phạm vi:**
  - Giao diện **Exam Editor 2 cột** (soạn thảo & xem trước bản in A4).
  - **Exam Validator:** kiểm tra 12 lỗi nội dung & quy tắc định dạng A4 (font, cỡ chữ, căn lề, đánh số, tràn trang/ngắt trang).
  - Quản lý Mẫu định dạng đề thi (`ExamTemplates`: lề, font, logo, header/footer).
  - Xuất **DOCX** (`docx`), xuất **PDF** (nhúng font tiếng Việt), và **Print Layout** chuyên dụng.
  - Hỗ trợ đủ 7 dạng tài liệu xuất (Đề thi, Đáp án, Đề kèm đáp án, Hướng dẫn chấm, Ma trận, Đề cương, Gói nhiều mã đề) + lưu lịch sử `ExamExports`.
- **Gate-Check:** Tests Exam Validator + tests sinh file DOCX/PDF thành công, không lỗi font, đúng cấu trúc, kiểm tra Print Layout E2E.

### Giai đoạn 6 – Tích hợp AI An toàn, Báo cáo, Sao lưu & Tối ưu
- **Phạm vi:**
  - Tích hợp AI phía backend (Gemini/OpenAI) kèm guardrails cứng: hỗ trợ soạn câu hỏi, hỗ trợ kiểm tra lỗi/trùng lặp/cảnh báo giáo lý, phân tích đề cương & gợi ý ma trận.
  - Dashboard nâng cao theo quyền + 8 loại Báo cáo chuyên sâu (xuất Excel & PDF).
  - Cơ chế Sao lưu & Khôi phục toàn bộ 29 bảng (`Backup Service`).
  - Tối ưu hiệu năng, kiểm thử E2E toàn hệ thống & hoàn thiện tài liệu hướng dẫn sử dụng / quản trị / triển khai Vercel.
- **Gate-Check:** Hoàn thành đủ 23 tiêu chuẩn nghiệm thu (Phần XX) và kiểm thử bảo mật/phân quyền toàn diện.

