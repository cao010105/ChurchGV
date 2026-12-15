# THIẾT KẾ CƠ SỞ DỮ LIỆU & SƠ ĐỒ ERD (29 BẢNG)
## Hệ thống Ngân hàng Câu hỏi & Tạo Đề thi Nhà thờ (CHURCH EXAM SYSTEM)

---

## 1. Quy ước Chung cho Cơ sở Dữ liệu

1. **Khóa chính (Primary Key):** Sử dụng **ULID có tiền tố** (ví dụ: `usr_01JFX...`, `qst_01JFX...`, `exm_01JFX...`) giúp dễ đọc, sắp xếp theo thời gian và hoàn toàn độc lập với số thứ tự hàng của Google Sheets.
2. **Trường kiểm toán chuẩn:** Mọi bảng nghiệp vụ đều có `created_at` (ISO-8601 UTC), `updated_at`, và `created_by` / `updated_by` (nếu phù hợp).
3. **Không xóa cứng (Soft Delete / Archive):** Các bảng chính sử dụng cột `status` (`ACTIVE`, `INACTIVE`, `ARCHIVED`) thay vì xóa dòng vật lý, nhằm bảo vệ toàn vẹn lịch sử và khóa ngoại.
4. **Sẵn sàng chuyển đổi sang PostgreSQL/Supabase:** Kiểu dữ liệu được chuẩn hóa giữa Google Sheets (chuỗi UTF-8, ISO date, JSON string) và PostgreSQL (`TEXT`, `TIMESTAMPTZ`, `JSONB`, `INTEGER`, `NUMERIC`, `BOOLEAN`).

---

## 2. Sơ đồ Quan hệ Thực thể (ERD)

```mermaid
erDiagram
    Users ||--o{ UserRoles : has
    Roles ||--o{ UserRoles : assigned_to
    Roles ||--o{ RolePermissions : grants
    Permissions ||--o{ RolePermissions : defined_in
    Users ||--o{ UserScopes : scoped_by

    Classes ||--o{ Subjects : contains
    SchoolYears ||--o{ Terms : divides_into
    Subjects ||--o{ Lessons : has
    Lessons ||--o{ Topics : covers

    Classes ||--o{ Questions : classifies
    Subjects ||--o{ Questions : classifies
    Lessons ||--o{ Questions : links
    Topics ||--o{ Questions : links
    Questions ||--o{ QuestionVersions : tracks
    QuestionVersions ||--o{ QuestionOptions : contains
    Questions ||--o{ QuestionSubmissions : submitted_via
    QuestionSubmissions ||--o{ QuestionApprovals : reviewed_by
    ApprovalPolicies ||--o{ QuestionSubmissions : governs

    Classes ||--o{ ExamBlueprints : defines
    Subjects ||--o{ ExamBlueprints : defines
    ExamBlueprints ||--o{ ExamBlueprintItems : specifies
    ExamBlueprints ||--o{ Exams : generates
    ExamTemplates ||--o{ Exams : formats
    Exams ||--o{ ExamVersions : snapshots
    ExamVersions ||--o{ ExamQuestions : freezes
    Exams ||--o{ ExamExports : produces

    Questions ||--o{ Attachments : attaches
    Users ||--o{ Notifications : receives
    Users ||--o{ ActivityLogs : performs
```

---

## 3. Đặc tả Chi tiết 29 Bảng / Google Sheets Tabs

### Nhóm A: Tài khoản, Vai trò & Phân quyền (6 bảng)

| # | Tên bảng | Các cột chính (Khóa chính in đậm) | Mô tả & Ràng buộc |
|---|---|---|---|
| 1 | **`Users`** | **`id`**, `email` (UNIQUE), `full_name`, `avatar_url`, `phone`, `status` (`ACTIVE`/`PENDING`/`SUSPENDED`/`DISABLED`), `last_login_at`, `created_at`, `updated_at`, `created_by`, `updated_by` | Lưu thông tin người dùng Google OAuth. Không lưu mật khẩu. |
| 2 | **`Roles`** | **`id`**, `code` (UNIQUE: `SUPER_ADMIN`, `EDUCATION_ADMIN`, `PRIEST_APPROVER`, `SENIOR_LEADER_APPROVER`, `TEACHER_LEADER`, `VIEWER`), `name`, `description`, `is_system`, `status`, `created_at`, `updated_at` | Danh mục vai trò chuẩn RBAC. |
| 3 | **`Permissions`** | **`id`**, `code` (UNIQUE: `questions:view`, `questions:approve`...), `module`, `action` (`VIEW`, `CREATE`, `EDIT`, `DELETE`, `SUBMIT`, `APPROVE`, `REJECT`, `EXPORT`, `MANAGE`, `RESTORE`, `VIEW_AUDIT`), `description`, `created_at` | Ma trận quyền nguyên tử theo từng module. |
| 4 | **`UserRoles`** | **`id`**, `user_id` (FK→Users), `role_id` (FK→Roles), `assigned_by`, `created_at` | Quan hệ N-N giữa Người dùng và Vai trò. Unique `(user_id, role_id)`. |
| 5 | **`RolePermissions`** | **`id`**, `role_id` (FK→Roles), `permission_id` (FK→Permissions), `created_at` | Quan hệ N-N giữa Vai trò và Quyền. Unique `(role_id, permission_id)`. |
| 6 | **`UserScopes`** | **`id`**, `user_id` (FK→Users), `scope_type` (`ALL`, `CLASS`, `SUBJECT`, `CONTENT_GROUP`), `scope_id` (FK hoặc mã nhóm: `DOCTRINE`, `BIBLE`, `THEOLOGY`, `GENERAL`), `can_approve` (bool), `created_at`, `updated_at`, `created_by` | Giới hạn phạm vi dữ liệu cho từng người dùng theo lớp, môn hoặc nhóm nội dung. |

---

### Nhóm B: Lớp học & Chương trình Giảng dạy (6 bảng)

| # | Tên bảng | Các cột chính | Mô tả & Ràng buộc |
|---|---|---|---|
| 7 | **`Classes`** | **`id`**, `code` (UNIQUE), `name`, `node_type` (`SECTOR`/`CLASS`), `parent_id` (FK→Classes, nullable cho Ngành, trỏ về Ngành cho Lớp), `description`, `sort_order`, `status` (`ACTIVE`/`HIDDEN`/`ARCHIVED`), `created_at`, `updated_at`, `created_by`, `updated_by` | Quản lý phân cấp **Ngành → Lớp** (bỏ trường độ tuổi). Khởi tạo 5 Ngành (`CHIÊN`, `ẤU`, `THIẾU`, `NGHĨA`, `HIỆP – DỰ TRƯỞNG`); Admin tạo các Lớp thuộc từng Ngành (VD: Khai tâm 1, Khai tâm 2, Thêm sức 1, Thêm sức 2...). |
| 8 | **`Subjects`** | **`id`**, `code` (UNIQUE), `name`, `description`, `class_ids_json` (mảng ID lớp áp dụng), `content_group` (`DOCTRINE`/`BIBLE`/`THEOLOGY`/`GENERAL`), `manager_user_id` (FK→Users), `status`, `created_at`, `updated_at`, `created_by`, `updated_by` | Quản lý Môn học gắn với lớp và nhóm nội dung (phục vụ QL-01). |
| 9 | **`SchoolYears`** | **`id`**, `code` (UNIQUE, VD: `2026-2027`), `name`, `start_date`, `end_date`, `is_current` (bool), `status` (`ACTIVE`/`ARCHIVED`), `created_at`, `updated_at`, `created_by` | Quản lý Năm học và lưu trữ năm học cũ. |
| 10 | **`Terms`** | **`id`**, `school_year_id` (FK→SchoolYears), `name` (HK1, HK2, Hè...), `start_date`, `end_date`, `teacher_assignments_json`, `status`, `created_at`, `updated_at`, `created_by` | Quản lý Học kỳ và phân công giáo viên theo kỳ. |
| 11 | **`Lessons`** | **`id`**, `subject_id` (FK→Subjects), `class_id` (FK→Classes), `school_year_id` (FK→SchoolYears), `chapter_name`, `lesson_number`, `title`, `key_points`, `scripture_refs`, `characters`, `events`, `objectives`, `references_json`, `status`, `created_at`, `updated_at`, `created_by`, `updated_by` | Quản lý Chương & Bài học chi tiết (câu Kinh Thánh, nhân vật, sự kiện, mục tiêu). |
| 12 | **`Topics`** | **`id`**, `subject_id` (FK→Subjects), `lesson_id` (FK→Lessons, nullable), `code`, `name`, `description`, `content_group` (`DOCTRINE`/`BIBLE`/`THEOLOGY`/`GENERAL`), `outline_notes`, `memorize_points`, `status`, `created_at`, `updated_at`, `created_by`, `updated_by` | Quản lý Chủ đề & nội dung Đề cương ôn tập liên kết trực tiếp với câu hỏi và ma trận. |

---

### Nhóm C: Ngân hàng Câu hỏi & Quy trình Phê duyệt QL-01 (6 bảng)

| # | Tên bảng | Các cột chính | Mô tả & Ràng buộc |
|---|---|---|---|
| 13 | **`Questions`** | **`id`**, `code` (UNIQUE, VD: `NHCH-AU-0001`), `class_id`, `subject_id`, `lesson_id`, `topic_id`, `content_group`, `question_type` (9 loại), `difficulty_level` (`REMEMBER`/`UNDERSTAND`/`APPLY`/`ANALYZE`), `status` (`DRAFT`/`PENDING`/`APPROVED`/`REJECTED`/`REVISION_REQUIRED`/`ARCHIVED`), `current_version_id` (FK→QuestionVersions), `approved_version_id` (FK→QuestionVersions, nullable), `content_hash` (SHA-256 chuẩn hóa để chống trùng), `usage_count`, `last_used_at`, `created_at`, `updated_at`, `created_by`, `updated_by` | Bảng gốc quản lý danh tính câu hỏi. **Chỉ câu có `status='APPROVED'` và `approved_version_id != null` mới được dùng tạo đề.** |
| 14 | **`QuestionVersions`** | **`id`**, `question_id` (FK→Questions), `version_number` (1, 2, 3...), `stem_html` (nội dung câu hỏi đã sanitize), `passage_text` (đoạn văn/Kinh Thánh nếu có), `scripture_citation`, `answer_key_json` (đáp án chuẩn hóa theo loại câu), `explanation_html`, `rubric_json` (thang điểm tự luận), `suggested_points`, `source_reference`, `notes`, `attachment_ids_json`, `version_status` (`DRAFT`/`PENDING`/`APPROVED`/`REJECTED`/`REVISION_REQUIRED`/`SUPERSEDED`), `created_at`, `created_by` | Lưu lịch sử mọi phiên bản câu hỏi. Khi sửa câu đã duyệt sẽ sinh `version_number + 1` ở trạng thái `PENDING`, không ghi đè bản `APPROVED` cũ. |
| 15 | **`QuestionOptions`** | **`id`**, `question_version_id` (FK→QuestionVersions), `option_key` (`A`, `B`, `C`, `D` hoặc `L1`/`R1` cho nối cột), `content_html`, `match_target_text` (cho nối cột), `is_correct` (bool), `sort_order`, `attachment_id`, `created_at` | Lưu các phương án trả lời gắn với từng `QuestionVersion`. |
| 16 | **`QuestionSubmissions`** | **`id`**, `question_id` (FK→Questions), `question_version_id` (FK→QuestionVersions), `policy_id` (FK→ApprovalPolicies), `submitted_by` (FK→Users), `submitted_at`, `current_step` (1 hoặc 2), `required_steps` (1 hoặc 2), `status` (`PENDING`/`APPROVED`/`REJECTED`/`REVISION_REQUIRED`/`CANCELLED`), `batch_import_id` (nếu từ Excel), `updated_at` | Hồ sơ trình duyệt câu hỏi trong hàng chờ Approval Center. |
| 17 | **`QuestionApprovals`** | **`id`**, `submission_id` (FK→QuestionSubmissions), `question_id`, `question_version_id`, `step_number`, `submitted_by`, `reviewer_id` (FK→Users), `action` (`APPROVE`/`REJECT`/`REQUEST_REVISION`), `reason` (bắt buộc khi Reject/Revision), `status_before`, `status_after`, `ai_review_snapshot_json` (nếu có dùng AI kiểm tra), `created_at` | **Bảng chỉ ghi thêm (Append-only).** Nhật ký phê duyệt không thể sửa/xóa. |
| 18 | **`ApprovalPolicies`** | **`id`**, `name`, `content_group` (`DOCTRINE`/`BIBLE`/`THEOLOGY`/`GENERAL`), `class_id` (nullable = mọi lớp), `subject_id` (nullable), `step1_role_codes_json` (VD: `["SENIOR_LEADER_APPROVER","EDUCATION_ADMIN"]`), `requires_priest_step2` (bool), `allow_priest_direct_approve` (bool), `is_active`, `created_at`, `updated_at`, `updated_by` | Cấu hình quy trình duyệt 1 cấp hoặc 2 cấp theo nhóm nội dung. |

---

### Nhóm D: Đề cương, Ma trận, Tạo Đề thi & Xuất File (7 bảng)

| # | Tên bảng | Các cột chính | Mô tả & Ràng buộc |
|---|---|---|---|
| 19 | **`ExamBlueprints`** | **`id`**, `code`, `title`, `class_id`, `subject_id`, `school_year_id`, `term_id`, `exam_type` (`QUIZ_15`/`MIDTERM`/`FINAL`/`CUSTOM`), `total_questions`, `total_points`, `duration_minutes`, `outline_summary_json` (thông tin đề cương ôn tập), `status` (`DRAFT`/`VALIDATED`/`ARCHIVED`), `created_at`, `updated_at`, `created_by`, `updated_by` | Quản lý Đề cương & Ma trận đề thi. |
| 20 | **`ExamBlueprintItems`** | **`id`**, `blueprint_id` (FK→ExamBlueprints), `topic_id` (FK→Topics), `lesson_id` (nullable), `difficulty_level`, `question_type`, `question_count`, `points_per_question`, `total_points`, `created_at`, `updated_at` | Từng ô (cell) của ma trận đề thi; dùng làm điều kiện truy vấn thực tế khi tạo đề. |
| 21 | **`Exams`** | **`id`**, `code` (UNIQUE), `title`, `class_id`, `subject_id`, `school_year_id`, `term_id`, `blueprint_id` (FK→ExamBlueprints), `template_id` (FK→ExamTemplates), `exam_type`, `exam_date`, `duration_minutes`, `total_points`, `selection_mode` (`AUTO`/`MANUAL`/`HYBRID`), `avoid_recent_reuse` (bool), `status` (`DRAFT`/`VALIDATED`/`LOCKED`/`ARCHIVED`), `current_version_id`, `created_at`, `updated_at`, `created_by`, `updated_by` | Bảng quản lý đề thi chính. |
| 22 | **`ExamVersions`** | **`id`**, `exam_id` (FK→Exams), `version_number`, `exam_code` (`001`, `002`, `003`... cho nhiều mã đề), `header_config_json` (tên nhà thờ, tiêu đề, hướng dẫn, khung học sinh), `blueprint_snapshot_json` (bản sao ma trận tại thời điểm tạo), `validation_report_json` (kết quả Exam Validator), `is_locked` (bool), `created_at`, `created_by` | Lưu phiên bản và các **Mã đề độc lập** (`001`, `002`, `003`). |
| 23 | **`ExamQuestions`** | **`id`**, `exam_version_id` (FK→ExamVersions), `source_question_id` (FK→Questions), `source_question_version_id` (FK→QuestionVersions), `order_index`, `section_title`, `points`, `question_snapshot_json` (toàn bộ nội dung, phương án đã đảo, đáp án đúng tương ứng, ảnh, rubric), `created_at` | **Snapshot bất biến của từng câu hỏi trong đề thi.** Sửa ngân hàng sau này không ảnh hưởng bảng này. |
| 24 | **`ExamTemplates`** | **`id`**, `name`, `paper_size` (`A4`), `margins_json` (top/right/bottom/left mm), `font_family`, `font_size_pt`, `line_spacing`, `paragraph_spacing`, `header_html`, `footer_html`, `logo_attachment_id`, `numbering_style` (`Câu 1:`, `1.`), `answer_layout` (`INLINE_4_COL`/`2_COL`/`1_COL`), `is_default`, `status`, `created_at`, `updated_at`, `updated_by` | Mẫu định dạng in ấn & xuất DOCX/PDF do Admin cấu hình. |
| 25 | **`ExamExports`** | **`id`**, `exam_id`, `exam_version_id`, `export_type` (`EXAM_ONLY`/`ANSWER_KEY`/`EXAM_WITH_ANSWERS`/`GRADING_RUBRIC`/`MATRIX`/`OUTLINE`/`MULTI_CODE_BUNDLE`), `file_format` (`DOCX`/`PDF`/`PRINT`), `template_id`, `file_attachment_id`, `exported_by`, `created_at` | Lưu lịch sử các lần xuất đề thi, đáp án và file đã tạo. |

---

### Nhóm E: Lưu trữ, Thông báo, Nhật ký & Cấu hình (4 bảng)

| # | Tên bảng | Các cột chính | Mô tả & Ràng buộc |
|---|---|---|---|
| 26 | **`Attachments`** | **`id`**, `file_name`, `mime_type`, `file_size_bytes`, `storage_provider` (`GOOGLE_DRIVE`/`R2`/`LOCAL`), `storage_file_id`, `entity_type` (`QUESTION`/`EXAM_TEMPLATE`/`EXPORT`/`OUTLINE`), `entity_id`, `uploaded_by`, `created_at` | Quản lý hình ảnh câu hỏi, logo nhà thờ, file xuất. |
| 27 | **`Notifications`** | **`id`**, `user_id` (FK→Users), `type` (`SUBMISSION_PENDING`/`APPROVED`/`REJECTED`/`REVISION_REQUIRED`/`ACCOUNT_APPROVED`), `title`, `message`, `link_url`, `is_read` (bool), `created_at` | Thông báo realtime/in-app cho người duyệt và giáo viên. |
| 28 | **`ActivityLogs`** | **`id`**, `user_id`, `user_email`, `action` (`LOGIN`/`LOGOUT`/`CREATE_QUESTION`/`SUBMIT_QUESTION`/`APPROVE_QUESTION`/`REJECT_QUESTION`/`CREATE_EXAM`/`EXPORT_EXAM`/`UPDATE_ROLE`/`SUSPEND_USER`/`UPDATE_SETTINGS`...), `entity_type`, `entity_id`, `changes_json` (diff trước/sau), `metadata_json` (IP, User-Agent, mã đề), `created_at` | **Nhật ký hệ thống (Audit Log) bất biến.** Không cho phép sửa/xóa. |
| 29 | **`SystemSettings`** | **`id`**, `key` (UNIQUE), `value_json`, `category` (`GENERAL`/`AUTH`/`APPROVAL`/`EXAM`/`AI`/`BACKUP`), `description`, `updated_at`, `updated_by` | Cấu hình tên hiển thị nhà thờ, cấp độ khó tùy chỉnh, bật/tắt AI, chính sách sao lưu. |

---

## 4. Lộ trình Chuyển đổi sang PostgreSQL / Supabase
Khi hệ thống vượt ngưỡng ~10.000+ câu hỏi hoặc cần truy vấn đồng thời cao:
1. Dùng schema 29 bảng trên sinh thẳng file SQL/Prisma/Drizzle migration (toàn bộ khóa chính ULID và cấu trúc JSONB tương thích 100%).
2. Chạy tool `scripts/migrate-sheets-to-postgres.ts` đọc lần lượt 29 tabs theo thứ tự phụ thuộc khóa ngoại (Nhóm A → B → C → D → E).
3. Chuyển biến môi trường `DB_PROVIDER=postgres` và `DATABASE_URL=...`. Tầng Business Logic, RBAC, UI và Tests giữ nguyên không cần viết lại.

