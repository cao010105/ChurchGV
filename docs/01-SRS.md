# TÀI LIỆU ĐẶC TẢ YÊU CẦU NGHIỆP VỤ (SRS)
## Hệ thống Ngân hàng Câu hỏi & Tạo Đề thi Nhà thờ (CHURCH EXAM SYSTEM)

- **Phiên bản:** 1.0 (Giai đoạn Thiết kế & Thống nhất Kiến trúc)
- **Trạng thái:** Chờ xác nhận từ Chủ đầu tư / Ban Giáo lý
- **Nguyên tắc cốt lõi:** `NGÂN HÀNG CÂU HỎI → PHÊ DUYỆT (QL-01) → NGÂN HÀNG CHÍNH THỨC → TẠO ĐỀ THI → KIỂM TRA → XUẤT ĐỀ`

---

## 1. Phân tích Yêu cầu & Phạm vi Sản phẩm

### 1.1. Mục tiêu Nghiệp vụ
Xây dựng nền tảng web chuẩn SaaS phục vụ công tác giáo dục giáo lý trong nhà thờ, giải quyết 4 bài toán thực tế:
1. **Tập trung hóa & chuẩn hóa tri thức:** Lưu trữ câu hỏi có cấu trúc theo Ngành/Lớp, Môn học, Năm học/Học kỳ, Bài học, Chủ đề, Mức độ nhận thức và 9 loại hình câu hỏi.
2. **Kiểm soát chặt chẽ tính chính thống (Quy trình QL-01):** Mọi câu hỏi đều phải qua kiểm duyệt trước khi sử dụng trong đề thi chính thức; nội dung Giáo lý/Kinh Thánh/Thần học có cơ chế phê duyệt bổ sung từ Cha.
3. **Tự động hóa tạo đề theo ma trận & bảo toàn lịch sử:** Sinh đề thi tự động/thủ công/kết hợp dựa trên ma trận thật, hỗ trợ trộn nhiều mã đề tự động khớp đáp án, và lưu snapshot bất biến để đề thi cũ không bị biến dạng khi ngân hàng thay đổi.
4. **Chuẩn hóa in ấn & hỗ trợ AI an toàn:** Biên tập 2 cột (soạn thảo & xem trước bản in A4), kiểm tra nội dung/định dạng tự động (Exam Validator), xuất DOCX/PDF/In trực tiếp chuẩn mực, và tích hợp AI chỉ ở vai trò trợ lý (không tự phê duyệt, không vượt QL-01).

### 1.2. Các nguyên tắc bất biến (Hard Invariants)
| Mã | Nguyên tắc | Cơ chế cưỡng chế |
|---|---|---|
| **INV-01** | Không đề thi chính thức nào được chứa câu hỏi chưa duyệt (`DRAFT`, `PENDING`, `REJECTED`, `REVISION_REQUIRED`, `ARCHIVED`). | Bắt buộc lọc `status = APPROVED` và `approved_version_id != null` ở tầng Business Logic & Data Access, kiểm tra lại bởi Exam Validator trước khi lưu/xuất. |
| **INV-02** | Không tự động cấp quyền Admin cho tài khoản Google đăng nhập lần đầu. | Tài khoản mới mặc định vào trạng thái `PENDING` (chờ Admin duyệt) hoặc bị từ chối nếu không nằm trong danh sách mời; chỉ có Super Admin khởi tạo qua biến môi trường `BOOTSTRAP_SUPER_ADMIN_EMAIL`. |
| **INV-03** | Không ai được tự phê duyệt câu hỏi do chính mình tạo hoặc gửi. | Kiểm tra `actor.userId !== submission.submittedBy && actor.userId !== question.createdBy` ở backend. |
| **INV-04** | Chỉnh sửa nội dung câu hỏi đã duyệt không ghi đè bản đã duyệt. | Tạo `QuestionVersion` mới ở trạng thái `PENDING`; bản `APPROVED` cũ vẫn khả dụng cho đến khi bản mới được duyệt. |
| **INV-05** | Đề thi đã tạo phải giữ nguyên nội dung gốc bất chấp thay đổi sau này ở ngân hàng câu hỏi. | Lưu toàn bộ dữ liệu câu hỏi, phương án, đáp án, điểm, ảnh, thứ tự dưới dạng snapshot JSON trong `ExamQuestions` và `ExamVersions`. |
| **INV-06** | AI không có quyền ghi vào ngân hàng chính thức hay tự tạo câu hỏi bù thiếu cho đề thi. | Mọi kết quả AI chỉ trả về dưới dạng bản nháp gợi ý cho người dùng xem xét hoặc báo cáo cảnh báo. |
| **INV-07** | Không xóa cứng dữ liệu nghiệp vụ quan trọng & không sửa/xóa Audit Log. | Dùng soft-delete / trạng thái `ARCHIVED`; `ActivityLogs` và `QuestionApprovals` là bảng chỉ ghi thêm (append-only). |

---

## 2. Các Quyết định Thiết kế Đã Thống nhất

1. **Cơ cấu Ngành → Lớp (không dùng độ tuổi):**
   - Bỏ trường độ tuổi; bảng `Classes` dùng mô hình phân cấp 2 tầng: **Ngành (`SECTOR`)** (`CHIÊN`, `ẤU`, `THIẾU`, `NGHĨA`, `HIỆP – DỰ TRƯỞNG`) và **Lớp (`CLASS`)** do Admin tạo trực tiếp thuộc từng Ngành (ví dụ: *Khai tâm 1, Khai tâm 2, Rước lễ 1, Thêm sức 1, Thêm sức 2...*).
2. **Xác thực Google OAuth (không dùng Firebase):**
   - Dùng **Auth.js (NextAuth v5) với Google OAuth Provider** thuần server-side (HTTP-only cookie session).
3. **Đăng nhập Google mở rộng & phân quyền Admin:**
   - Bất kỳ tài khoản Google nào cũng có thể đăng nhập vào hệ thống; tài khoản mới lần đầu đăng nhập tự động được tạo ở trạng thái `ACTIVE` với vai trò mặc định không phải Admin (`TEACHER_LEADER`, cấu hình được trong `SystemSettings`).
   - **Tuyệt đối không tự cấp quyền Admin:** Tài khoản `SUPER_ADMIN` / `ADMIN` do quản trị viên tự thêm trực tiếp vào DB (hoặc khởi tạo qua `BOOTSTRAP_SUPER_ADMIN_EMAIL`). Tài khoản bị `SUSPENDED` hoặc `DISABLED` sẽ bị chặn đăng nhập.
4. **Xuất PDF & In ấn trên Vercel:**
   - Dùng **`@react-pdf/renderer`** (nhúng font tiếng Việt chuẩn) cho xuất PDF server-side, kết hợp **Print Layout `@media print` A4** cho in trực tiếp.
5. **Lưu trữ hình ảnh & AI:**
   - Hình ảnh lưu qua **Google Drive API** (chung Service Account với Google Sheets). AI tích hợp phía backend với provider trừu tượng (mặc định Gemini / hỗ trợ OpenAI).

---

## 3. Luồng Nghiệp vụ Cốt lõi (Business Flows)

### 3.1. Luồng Đăng nhập & Kiểm tra Trạng thái Tài khoản
```mermaid
flowchart TD
    A[Người dùng nhấn Đăng nhập Google] --> B[Google OAuth 2.0 xác thực]
    B --> C[Backend nhận profile & email đã xác minh]
    C --> D{Email có trong bảng Users?}
    D -- Không --> E{Email == BOOTSTRAP_SUPER_ADMIN?}
    E -- Có --> F[Tạo User ACTIVE + gán SUPER_ADMIN]
    E -- Không --> G[Tạo User trạng thái PENDING + ghi AuditLog]
    G --> H[Chuyển trang Chờ cấp quyền]
    D -- Có --> I{Kiểm tra User.status}
    I -- PENDING --> H
    I -- SUSPENDED / DISABLED --> J[Từ chối đăng nhập + thông báo liên hệ Admin]
    I -- ACTIVE --> K[Cập nhật last_login_at + nạp Roles, Permissions, Scopes]
    K --> L[Cấp Session Cookie HTTP-only + ghi AuditLog]
    L --> M[Chuyển hướng Dashboard theo quyền]
```

### 3.2. Luồng Phê duyệt Câu hỏi (Quy trình QL-01)
```mermaid
stateDiagram-v2
    [*] --> DRAFT: Giáo viên tạo câu hỏi / Import Excel
    DRAFT --> PENDING: Gửi duyệt (SUBMIT)
    PENDING --> PENDING: Bước 1 duyệt xong (nếu policy yêu cầu Bước 2 của Cha)
    PENDING --> APPROVED: Phê duyệt hoàn tất (APPROVE)
    PENDING --> REVISION_REQUIRED: Yêu cầu chỉnh sửa (có lý do bắt buộc)
    PENDING --> REJECTED: Từ chối (có lý do bắt buộc)
    REVISION_REQUIRED --> PENDING: Giáo viên sửa & gửi duyệt lại
    APPROVED --> PENDING: Sửa nội dung ảnh hưởng tính chính xác (tạo QuestionVersion mới)
    APPROVED --> ARCHIVED: Lưu trữ câu hỏi
    ARCHIVED --> APPROVED: Khôi phục (cần quyền RESTORE)
```

**Quy tắc phân cấp duyệt (`ApprovalPolicies`):**
- Mặc định câu hỏi thông thường (ví dụ: Lịch sử, Sinh hoạt, Tổng quan bài học): **1 bước duyệt** bởi `SENIOR_LEADER_APPROVER` (trong đúng phạm vi Lớp/Môn được giao) hoặc `EDUCATION_ADMIN` / `PRIEST_APPROVER` / `SUPER_ADMIN`.
- Câu hỏi thuộc nhóm nội dung đánh dấu `requires_priest_approval = true` (Giáo lý, Kinh Thánh, Thần học): **2 bước duyệt** — Bước 1: Huynh trưởng cấp cao / Admin giáo dục kiểm tra sư phạm & chính tả; Bước 2: **Cha (`PRIEST_APPROVER`)** phê duyệt chính thức về mặt giáo lý/thần học. (Cha cũng có thể duyệt trực tiếp nếu cấu hình cho phép).

### 3.3. Luồng Tạo Đề thi theo Ma trận & Tạo Nhiều Mã đề
```mermaid
flowchart TD
    A[Chọn Lớp, Môn, Năm học, Học kỳ, Loại đề] --> B[Cấu hình đề: Thời gian, Tổng điểm, Chế độ chọn]
    B --> C[Chọn Đề cương & Ma trận đề thi]
    C --> D[Kiểm tra tính hợp lệ Ma trận]
    D -- Lỗi ma trận --> C
    D -- Hợp lệ --> E[Truy vấn Ngân hàng Câu hỏi]
    E --> F[Bắt buộc lọc: status=APPROVED + đúng Lớp/Môn/Chủ đề/Độ khó/Loại]
    F --> G{Đủ câu hỏi theo từng ô Ma trận?}
    G -- Thiếu --> H[Báo lỗi chi tiết: Chủ đề nào, Mức độ nào, Loại nào, Thiếu bao nhiêu câu]
    G -- Đủ --> I[Ưu tiên câu ít dùng nếu bật chống trùng + phân bổ điểm]
    I --> J[Tạo Snapshot ExamVersion v1 & ExamQuestions]
    J --> K{Tạo nhiều mã đề 001, 002... ?}
    K -- Có --> L[Đảo thứ tự câu hỏi & đảo phương án trắc nghiệm + cập nhật lại đáp án đúng]
    L --> M[Lưu Snapshot độc lập cho từng mã đề]
    K -- Không --> N[Chuyển sang Exam Editor]
    M --> N
    N --> O[Chạy Exam Validator: Kiểm tra Nội dung & Định dạng]
    O -- Đạt --> P[Lưu chính thức & Xuất DOCX / PDF / In trực tiếp]
```

### 3.4. Luồng Nhập Câu hỏi Hàng loạt (Bulk Import Excel/CSV)
1. Tải file mẫu Excel chuẩn có sẵn dropdown/hướng dẫn cho 9 loại câu hỏi và 4 mức độ.
2. Upload file `.xlsx` hoặc `.csv` → Backend parse và validate từng dòng (kiểm tra lớp, môn, chủ đề tồn tại; kiểm tra cấu trúc đáp án theo loại câu hỏi; phát hiện trùng lặp nội dung với ngân hàng hiện có bằng chuẩn hóa văn bản + độ tương đồng).
3. Hiển thị bảng Xem trước (Preview) đánh dấu rõ dòng hợp lệ, dòng cảnh báo trùng, dòng lỗi chi tiết theo cột.
4. Người dùng sửa trực tiếp các dòng lỗi trên giao diện hoặc tải lại file đã sửa.
5. Xác nhận nhập → Hệ thống tạo câu hỏi ở trạng thái `DRAFT` hoặc gửi hàng loạt vào `PENDING` (tạo `QuestionSubmissions`). **Tuyệt đối không tự chuyển sang `APPROVED`.**

---

## 4. Đặc tả Chi tiết Các Module Chức năng

### 4.1. Quản lý Lớp học & Chương trình Giảng dạy
- **Ngành/Lớp (`Classes`):** Hỗ trợ CRUD, ẩn, lưu trữ. Khởi tạo sẵn 5 ngành: `CHIÊN` (3–6 tuổi), `ẤU` (7–10 tuổi), `THIẾU` (8–14 tuổi), `NGHĨA` (15–17 tuổi), `HIỆP – DỰ TRƯỞNG` (18+ tuổi).
- **Môn học (`Subjects`):** Mã môn, tên môn, mô tả, liên kết lớp áp dụng, người phụ trách, trạng thái.
- **Năm học & Học kỳ (`SchoolYears`, `Terms`):** Ngày bắt đầu/kết thúc, học kỳ 1/2/hè, phân công giáo viên, lưu trữ năm học cũ.
- **Bài học & Chủ đề (`Lessons`, `Topics`):** Chương, bài học, chủ đề, nội dung trọng tâm, câu Kinh Thánh liên quan, nhân vật, sự kiện, mục tiêu bài học, tài liệu tham khảo.

### 4.2. Ngân hàng Câu hỏi (9 Loại Câu hỏi)
Mỗi loại câu hỏi được lưu cấu trúc chuẩn hóa trong `QuestionVersions.content_json` và bảng `QuestionOptions`:
1. `SINGLE_CHOICE`: 2–6 phương án, đúng duy nhất 1 đáp án.
2. `MULTIPLE_CHOICE`: 2–8 phương án, ≥ 2 đáp án đúng.
3. `TRUE_FALSE`: 2 phương án cố định (Đúng / Sai) hoặc danh sách mệnh đề Đúng/Sai.
4. `FILL_IN_BLANK`: Văn bản có đánh dấu `{{1}}`, `{{2}}` và danh sách đáp án chấp nhận cho từng chỗ trống.
5. `MATCHING`: Danh sách cặp cột A và cột B + ánh xạ đáp án đúng.
6. `SHORT_ESSAY`: Đáp án mẫu, từ khóa chấm điểm, thang điểm chi tiết.
7. `LONG_ESSAY`: Gợi ý dàn ý, tiêu chí chấm điểm (rubric) theo từng ý.
8. `IMAGE_BASED`: Câu hỏi có ảnh đính kèm (từ bảng `Attachments`) kết hợp kiểu trả lời trắc nghiệm hoặc tự luận.
9. `PASSAGE_SCRIPTURE`: Trích đoạn Kinh Thánh / văn bản (có trích dẫn sách, chương, câu) kèm câu hỏi con hoặc câu hỏi đơn.

### 4.3. Exam Validator (Kiểm tra Nội dung & Định dạng)
- **Kiểm tra nội dung (12 quy tắc):** Câu hỏi trống; câu hỏi trùng lặp trong cùng đề; thiếu phương án; thiếu đáp án; nhiều đáp án đúng không hợp lệ ở câu `SINGLE_CHOICE`; thiếu thang điểm tự luận; điểm câu ≤ 0; tổng điểm không khớp cấu hình; sai lệch số câu so với ma trận; câu hỏi không có `approved_version_id` hợp lệ; hình ảnh lỗi/không tải được; nội dung bị cắt ngắn.
- **Kiểm tra định dạng (A4 Print Layout):** Font chữ & cỡ chữ đồng nhất theo `ExamTemplates`; giãn dòng & khoảng cách đoạn; căn lề (Justify cho đoạn văn); đánh số câu & phương án liên tục (A, B, C, D); kiểm tra tràn trang hoặc câu hỏi bị ngắt đôi bất hợp lý (orphan/widow); Header, Footer, Logo nhà thờ, số trang.

### 4.4. Xuất Tài liệu & In ấn
- **7 dạng tài liệu xuất:** Đề thi; Đáp án; Đề thi kèm đáp án; Hướng dẫn chấm (Rubric); Ma trận đề; Đề cương ôn tập; Gói nhiều mã đề (ZIP hoặc gộp file có ngắt trang).
- **Định dạng:** `.docx` (Microsoft Word chỉnh sửa được), `.pdf` (không lỗi font tiếng Việt, giữ ảnh & bố cục), và **Print Layout** (`@media print` ẩn toàn bộ sidebar/topbar).

### 4.5. Tích hợp AI An toàn
- **Hỗ trợ soạn câu hỏi:** Gợi ý diễn đạt, sửa chính tả, đề xuất phương án nhiễu (distractors), gợi ý mức độ nhận thức, phân loại chủ đề, kiểm tra câu mơ hồ, gợi ý trích dẫn Kinh Thánh/giáo lý.
- **Hỗ trợ kiểm duyệt:** Phát hiện trùng lặp ngữ nghĩa, thiếu dữ kiện, nghi ngờ sai đáp án, lỗi ngữ pháp, đánh giá phù hợp độ tuổi (Chiên/Ấu/Thiếu/Nghĩa/Hiệp), đối chiếu tài liệu tham khảo, cảnh báo nguy cơ sai lệch giáo lý để Cha lưu ý.
- **Hỗ trợ đề cương & ma trận:** Đọc tài liệu tải lên (PDF/DOCX/TXT), tóm tắt, đề xuất chia chủ đề và tỷ lệ ma trận.

---

## 5. Tiêu chuẩn Nghiệm thu Tổng thể
Hệ thống chỉ hoàn thành khi vượt qua đủ **23 tiêu chuẩn nghiệm thu** tại Phần XX của Master Prompt, có bằng chứng kiểm thử tự động (Unit + Integration + E2E) cho 5 nhóm trọng yếu: Authentication, Authorization (RBAC + Scope), Approval (QL-01), Exam Generator (Matrix + Multi-code + Snapshot), và Export (DOCX/PDF/Print).

