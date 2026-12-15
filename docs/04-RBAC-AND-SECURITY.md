# THIẾT KẾ PHÂN QUYỀN (RBAC + DATA SCOPE) & BẢO MẬT
## Hệ thống Ngân hàng Câu hỏi & Tạo Đề thi Nhà thờ (CHURCH EXAM SYSTEM)

---

## 1. Mô hình Kiểm soát Truy cập 3 Tầng (3-Layer Authorization)

Mọi yêu cầu từ trình duyệt đến Backend (Server Actions / API Routes) đều phải vượt qua đủ 3 tầng kiểm tra trước khi chạm vào dữ liệu:

```mermaid
flowchart LR
    REQ[HTTP Request / Server Action] --> T1[Tầng 1: Authentication<br/>Session hợp lệ & User.status == ACTIVE]
    T1 --> T2[Tầng 2: RBAC Permission<br/>User có quyền module:action?]
    T2 --> T3[Tầng 3: Data Scope & Business Guard<br/>Đúng Lớp/Môn/Nhóm nội dung?<br/>Không tự duyệt câu của mình?]
    T3 --> BIZ[Thực thi Nghiệp vụ & Ghi AuditLog]
    T1 -- Fail --> E401[401 Unauthorized]
    T2 -- Fail --> E403A[403 Forbidden - Missing Permission]
    T3 -- Fail --> E403B[403 Forbidden - Out of Scope / Self-Approval]
```

---

## 2. Danh sách 11 Quyền Nguyên tử (Permissions)

| Quyền (`action`) | Ý nghĩa nghiệp vụ |
|---|---|
| `VIEW` | Xem danh sách và chi tiết dữ liệu trong phạm vi được cấp. |
| `CREATE` | Tạo mới bản ghi (câu hỏi đề xuất, đề thi, lớp, môn...). |
| `EDIT` | Chỉnh sửa bản ghi được phép (câu hỏi đã duyệt khi sửa sẽ sinh phiên bản chờ duyệt). |
| `DELETE` | Lưu trữ (`ARCHIVED`) hoặc xóa mềm bản ghi chưa phát sinh ràng buộc lịch sử. |
| `SUBMIT` | Gửi câu hỏi từ `DRAFT` hoặc `REVISION_REQUIRED` sang hàng chờ duyệt `PENDING`. |
| `APPROVE` | Phê duyệt câu hỏi ở bước duyệt được phân công. |
| `REJECT` | Từ chối hoặc yêu cầu chỉnh sửa câu hỏi (bắt buộc nhập lý do). |
| `EXPORT` | Xuất đề thi/đáp án/báo cáo ra DOCX, PDF, Excel hoặc in trực tiếp. |
| `MANAGE` | Quản trị cấu hình hệ thống, tài khoản, vai trò, phạm vi, chính sách duyệt, AI, sao lưu. |
| `RESTORE` | Khôi phục câu hỏi, đề thi, lớp học đã lưu trữ hoặc khôi phục từ bản sao lưu. |
| `VIEW_AUDIT` | Xem nhật ký phê duyệt toàn hệ thống và `ActivityLogs`. |

---

## 3. Ma trận Phân quyền chi tiết theo Vai trò & Module

Ký hiệu: `V`=VIEW, `C`=CREATE, `E`=EDIT, `D`=DELETE/ARCHIVE, `S`=SUBMIT, `A`=APPROVE, `R`=REJECT, `X`=EXPORT, `M`=MANAGE, `RS`=RESTORE, `AU`=VIEW_AUDIT.
*(Ghi chú: Admin có thể tinh chỉnh quyền từng vai trò trong bảng `RolePermissions`, bảng dưới là cấu hình chuẩn khởi tạo).*

| Module | 1. Super Admin | 2. Admin giáo dục | 3. Cha (Duyệt cấp cao) | 4. Huynh trưởng cấp cao | 5. Giáo viên / Huynh trưởng | 6. Viewer |
|---|---|---|---|---|---|---|
| **Tài khoản & Vai trò (`users`, `roles`)** | `V,C,E,D,M` | `V` | `V` | — | — | — |
| **Lớp học & Môn học (`classes`, `subjects`)** | `V,C,E,D,RS,M` | `V,C,E,D` | `V` | `V` (theo phạm vi) | `V` (theo phạm vi) | `V` (theo phạm vi) |
| **Chương trình & Bài học (`curriculum`)** | `V,C,E,D,RS` | `V,C,E,D` | `V` | `V,C,E` (theo phạm vi) | `V` (theo phạm vi) | `V` (theo phạm vi) |
| **Ngân hàng câu hỏi (`questions`)** | `V,C,E,D,S,RS,X` | `V,C,E,D,S,X` | `V,E` | `V,C,E,S` (theo phạm vi) | `V,C,E*,S` (chỉ sửa câu của mình) | `V` (theo phạm vi) |
| **Phê duyệt QL-01 (`approvals`)** | `V,A,R,M` | `V,A*,R*` (trong phạm vi) | `V,A,R` (bao gồm bước 2 Giáo lý/Kinh Thánh/Thần học) | `V,A*,R*` (bước 1 trong phạm vi) | `V` (chỉ xem lịch sử câu của mình) | — |
| **Đề cương & Ma trận (`blueprints`)** | `V,C,E,D,X` | `V,C,E,D,X` | `V` | `V,C,E,X` (theo phạm vi) | `V,C,E` (theo phạm vi) | `V` (theo phạm vi) |
| **Đề thi & Biên tập (`exams`)** | `V,C,E,D,RS,X` | `V,C,E,D,X` | `V,X` | `V,C,E,X` (theo phạm vi) | `V,C,E*,X*` (đề của mình; `X` nếu được cấp) | `V` (không `X` trừ khi cấp riêng) |
| **Mẫu đề thi (`templates`)** | `V,C,E,D,M` | `V,C,E` | `V` | `V` | `V` | `V` |
| **Báo cáo (`reports`)** | `V,X` | `V,X` | `V,X` | `V` (theo phạm vi) | — | `V` (nếu được cấp) |
| **Nhật ký hệ thống (`audit`)** | `V,AU,X` | `V,AU` (phạm vi giáo dục) | `V,AU` (nhật ký duyệt) | — | — | — |
| **Cài đặt, AI & Sao lưu (`settings`, `backup`)** | `V,M,RS` | `V` | — | — | — | — |

---

## 4. Phân quyền theo Phạm vi Dữ liệu (Data Scope Rules)

Bên cạnh vai trò, bảng `UserScopes` quyết định **dữ liệu nào** người dùng được nhìn thấy và thao tác:
- **`ALL`:** Áp dụng cho `SUPER_ADMIN`, `EDUCATION_ADMIN` (hoặc `PRIEST_APPROVER` toàn giáo xứ).
- **`CLASS`:** Giới hạn theo `class_id` (ví dụ: Huynh trưởng phụ trách ngành `ẤU` chỉ thấy và tạo câu hỏi/đề thi thuộc ngành `ẤU`).
- **`SUBJECT`:** Giới hạn theo `subject_id` (ví dụ: Giáo lý viên chỉ phụ trách môn `Kinh Thánh Tân Ước`).
- **`CONTENT_GROUP`:** Giới hạn theo nhóm nội dung (`DOCTRINE`, `BIBLE`, `THEOLOGY`, `GENERAL`), đặc biệt dùng cho phân quyền duyệt của Cha và Huynh trưởng cấp cao.

**Quy tắc kết hợp Scope:**
- Một người dùng có thể có nhiều bản ghi `UserScopes` (kết hợp theo logic OR giữa các scope cùng loại, AND với quyền của vai trò).
- Mọi truy vấn danh sách (`findMany`) ở tầng Service đều tự động gắn `scopeFilter(actor)` để người dùng không thể truy xuất câu hỏi/đề thi ngoài phạm vi ngay cả khi gọi trực tiếp API bằng ID khác.

---

## 5. Quy tắc Chống Vượt Quyền (Anti-Escalation Guards)

1. **Chống tự phê duyệt (Anti-Self-Approval):**
   - Trong `ApprovalService.review()`, nếu `actor.id === question.created_by` hoặc `actor.id === submission.submitted_by` → trả ngay `403 Forbidden ("Không được tự phê duyệt câu hỏi do chính mình tạo hoặc gửi")`.
2. **Chống tự nâng quyền:**
   - Người dùng tự sửa hồ sơ cá nhân (`/api/profile`) chỉ được phép cập nhật `full_name`, `phone`, `avatar_url`. Các trường `email`, `status`, `roles`, `scopes` bị loại bỏ hoàn toàn bởi Zod schema ở server.
3. **Bảo vệ Super Admin cuối cùng:**
   - Hệ thống cấm khóa (`SUSPENDED`/`DISABLED`) hoặc gỡ vai trò `SUPER_ADMIN` của tài khoản Super Admin đang hoạt động cuối cùng để tránh khóa chết hệ thống.
4. **Cưỡng chế Bước duyệt của Cha (`requires_priest_step2`):**
   - Với câu hỏi thuộc nhóm `DOCTRINE`, `BIBLE`, hoặc `THEOLOGY` (theo `ApprovalPolicies`), khi Huynh trưởng cấp cao bấm `APPROVE`, hệ thống chỉ ghi nhận `Step 1 Approved` và giữ trạng thái `PENDING` (chuyển `current_step = 2`) kèm thông báo đến `PRIEST_APPROVER`. Chỉ khi `PRIEST_APPROVER` (hoặc `SUPER_ADMIN` được ủy quyền) duyệt Bước 2, câu hỏi mới chuyển sang `APPROVED`.
5. **Khóa API Xuất Đề & Tạo Đề:**
   - Endpoint tạo đề thi bỏ qua mọi tham số `status` từ client và ép cứng điều kiện `question.status === 'APPROVED' && question.approved_version_id !== null`.

---

## 6. Cơ chế Nhật ký Kiểm toán (Audit Log)

Mọi hành động nhạy cảm đều đi qua `AuditLogger.log(...)` trong cùng luồng xử lý backend:
- **Nhóm xác thực:** `LOGIN_SUCCESS`, `LOGIN_BLOCKED_PENDING`, `LOGIN_BLOCKED_SUSPENDED`, `LOGOUT`.
- **Nhóm câu hỏi & QL-01:** `QUESTION_CREATE`, `QUESTION_UPDATE`, `QUESTION_BULK_IMPORT`, `QUESTION_SUBMIT`, `QUESTION_APPROVE_STEP1`, `QUESTION_APPROVE_FINAL`, `QUESTION_REJECT`, `QUESTION_REQUEST_REVISION`, `QUESTION_ARCHIVE`, `QUESTION_RESTORE`.
- **Nhóm đề thi & xuất file:** `BLUEPRINT_VALIDATE`, `EXAM_GENERATE`, `EXAM_EDIT`, `EXAM_LOCK`, `EXAM_EXPORT_DOCX`, `EXAM_EXPORT_PDF`, `EXAM_PRINT`.
- **Nhóm quản trị:** `USER_CREATE`, `USER_STATUS_CHANGE`, `USER_ROLE_CHANGE`, `USER_SCOPE_CHANGE`, `POLICY_UPDATE`, `SETTINGS_UPDATE`, `BACKUP_CREATE`.

