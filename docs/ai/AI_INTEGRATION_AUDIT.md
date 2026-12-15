# AI INTEGRATION AUDIT — CHURCH GV (AI EXAM BANK)

> **Phase:** Phase 0 — System Audit & Safe Integration Design  
> **Ngày thực hiện:** 2026-12-15  
> **Trạng thái:** Chỉ đọc & phân tích (0 thay đổi code nghiệp vụ, 0 tác động dữ liệu production)  
> **Production URL:** `https://church-gv.vercel.app`  
> **Repository:** `https://github.com/cao010105/ChurchGV`

---

## 1. Tóm tắt điều hành (Executive Summary)

Hệ thống **CHURCH GV** hiện đang vận hành ổn định trên nền tảng **Next.js 15 App Router + TypeScript strict + Tailwind CSS v4 + Auth.js v5 (Google OAuth) + Google Sheets API v4 (29 bảng) + Vercel Production**, với 30/30 bài kiểm thử tự động đạt chuẩn (`vitest`) và 0 lỗi biên dịch TypeScript.

Hệ thống **đã có sẵn một lớp nền AI tối giản** tại `src/modules/ai/` gồm 3 tác vụ chỉ-đọc (`assist_question`, `review_question`, `analyze_outline`) sử dụng Adapter Pattern (`IAiProvider` → `GeminiAiProvider` / `HeuristicAiFallbackProvider`). Tuy nhiên, để đạt chuẩn nền tảng **AI EXAM BANK – CHURCH EDUCATION INTELLIGENCE PLATFORM** (8 AI Agents, Church Knowledge Base / RAG, AI Core Engine, AI Center UI, Cost/Quota/Prompt/Job Governance), cần mở rộng có kiểm soát theo **6 Phase** mà **tuyệt đối không làm vỡ 29 bảng hiện có, không thay đổi Google OAuth, không phá vỡ phân cấp Ngành → Lớp, không vi phạm QL-01, và không ảnh hưởng Snapshot đề thi**.

---

## 2. Kiểm toán Kiến trúc & Công nghệ thực tế (Bước 1–2)

### 2.1. Công nghệ đã tích hợp thực tế (xác minh từ `package.json` & source code)

| Hạng mục | Thực tế trong source code | Trạng thái |
|---|---|---|
| Framework | Next.js `15.1.7` (App Router), React `19.0.0`, TypeScript `5.7.2` (strict) | Đang chạy production |
| UI & Styling | Tailwind CSS `4.0.0`, `lucide-react`, `class-variance-authority`, custom UI components (`src/components/ui/*`) | Đang chạy production |
| Authentication | `next-auth@5.0.0-beta.25` (Auth.js v5), Google OAuth 2.0 (`trustHost: true`), JWT 7 ngày | Đã xác minh trên Vercel |
| Database | `ITableStore` (`GoogleSheetsStore` 29 tabs + `MemoryTableStore` cho dev/test) | Đã khởi tạo 29 tabs thật trên Google Sheets |
| Document Export | `docx@9.16.2` (Word), `@react-pdf/renderer@4.9.2` (PDF), `exceljs@4.4.0` (Excel Import/Export) | Đang hoạt động |
| Validation | `zod@3.24.1` | Đang hoạt động |
| Google Drive Storage | Biến `GOOGLE_DRIVE_FOLDER_ID` mới khai báo trong `.env.example`, **chưa có adapter upload file thật** | Cần triển khai ở Phase 3 |
| AI Provider | `GeminiAiProvider` gọi REST `gemini-2.0-flash` + `HeuristicAiFallbackProvider` | Có nền tảng cơ bản (chỉ 3 tác vụ) |
| Testing | `vitest@2.1.8` (9 test suites, 30 tests passed) | Đang hoạt động |

### 2.2. Cấu trúc thư mục hiện tại

```text
src/
  auth.ts                         # Auth.js v5 (Google OAuth + Local Dev Credentials)
  app/
    (auth)/                       # login, pending-approval, privacy, terms
    (dashboard)/                  # overview (Lời Chúa mỗi ngày), questions, my-questions,
                                  # approvals, classes, subjects, curriculum, outlines,
                                  # blueprints, exams, exams/create, exams/[id]/editor,
                                  # reports, audit-logs, admin, settings, profile
    exams/[id]/print/             # Trang in A4
    api/                          # 26 REST Route Handlers (admin, ai/assist, approvals,
                                  # audit-logs, auth, blueprints, classes, curriculum,
                                  # exams, health, profile, questions, reports, subjects)
  components/                     # UI components theo module + shared/DepartmentClassSelector
  lib/
    audit/                        # logger.ts (append-only), format-audit.ts (tiếng Việt)
    auth/                         # session.ts (getCurrentActor)
    constants/                    # daily-verses.ts (31 câu Lời Chúa)
    db/                           # schema.ts (29 tabs), sheets-store.ts, memory-store.ts,
                                  # repositories.ts, question-repositories.ts,
                                  # curriculum-repositories.ts, exam-repositories.ts, seed-data.ts
    rbac/                         # authorization.ts (3 lớp: Role + Permission + Scope)
    services/                     # 12 business services (auth, user, class, subject,
                                  # curriculum, question, bulk-import, approval,
                                  # blueprint, exam-generator, exam-editor, exam-export)
    ui/                           # labels.ts (nhãn tiếng Việt không lộ code)
    validators/                   # phase1..4, exam-validator
  modules/
    ai/                           # domain/ai-provider.ts, application/ai-assistant-service.ts,
                                  # infrastructure/gemini-ai-provider.ts & heuristic-fallback
    backup/                       # backup-service.ts (29 bảng + SHA-256)
    classes/                      # department-class-service.ts (Ngành → Lớp)
    exams/                        # exam-header.ts, selection-strategy.ts, snapshot-factory.ts
    exports/                      # export-factory.ts, docx & pdf strategies
    reports/                      # report-service.ts (8 báo cáo quản trị)
  shared/                         # constants, domain/errors.ts, infrastructure/async-mutex.ts
  types/domain.ts                 # Toàn bộ domain interfaces & enums
```

---

## 3. Kiểm toán Cơ sở dữ liệu 29 bảng (Bước 3)

### 3.1. Hiện trạng 29 bảng trên Google Sheets (`src/lib/db/schema.ts`)

1. **Auth & RBAC (6 bảng):** `Users`, `Roles`, `Permissions`, `UserRoles`, `RolePermissions`, `UserScopes`.
2. **Học tập & Chương trình (6 bảng):** `Classes` (cây 2 cấp `SECTOR` → `CLASS` qua `parent_id`), `Subjects`, `SchoolYears`, `Terms`, `Lessons`, `Topics`.
3. **Ngân hàng câu hỏi & QL-01 (6 bảng):** `Questions`, `QuestionOptions`, `QuestionSubmissions`, `QuestionVersions`, `QuestionApprovals` (bất biến), `ApprovalPolicies`.
4. **Đề thi & Xuất bản (7 bảng):** `Exams`, `ExamBlueprints`, `ExamBlueprintItems`, `ExamQuestions` (chứa `question_snapshot_json`), `ExamVersions`, `ExamTemplates`, `ExamExports`.
5. **Hệ thống (4 bảng):** `Attachments`, `Notifications`, `ActivityLogs` (bất biến), `SystemSettings`.

### 3.2. Giới hạn kỹ thuật thực tế của Google Sheets cần lưu ý khi tích hợp AI

> [!WARNING]
> **Ràng buộc thực tế của Google Sheets API v4:**
> 1. **Giới hạn 50.000 ký tự / ô (cell)** và **10 triệu ô / toàn bộ Spreadsheet**.
> 2. **Rate Limit:** 60 lượt đọc / 60 lượt ghi mỗi phút cho mỗi người dùng/Service Account.
> 3. **Không có tìm kiếm vector (pgvector) hay full-text index native.**
> 4. **Vercel Serverless Timeout:** Gói Hobby giới hạn tối đa 10s–60s mỗi request (không hỗ trợ background worker chạy dài liên tục trong cùng process).

**Giải pháp kiến trúc thực tế cho từng giai đoạn:**
- **Ngắn hạn (Phase 1–5 trên Google Sheets hiện tại):**
  - Mở rộng `ITableStore` thêm nhóm bảng `AI_*` nhẹ, chuẩn hóa, **chỉ lưu metadata, văn bản đoạn trích (chunk ≤ 2.000 ký tự), và vector rút gọn hoặc BM25/TF-IDF + hybrid semantic score** (tối ưu số ô & tránh chạm giới hạn 50.000 ký tự/ô).
  - Sử dụng `getMany([...])` batch-read và cache TTL 30s (`GoogleSheetsStore`) để không vượt hạn mức 60 req/phút.
  - Với tài liệu nhị phân (PDF/DOCX/ảnh scan): trích xuất text phía server (`pdf-parse` / `mammoth` / Gemini multimodal OCR), lưu nội dung văn bản đã chia chunk vào `AI_Document_Chunks` (và file gốc lên Google Drive nếu cấu hình `GOOGLE_DRIVE_FOLDER_ID`).
- **Dài hạn (khi quy mô > 5.000 câu hỏi hoặc > 200 tài liệu lớn):**
  - Vì toàn bộ hệ thống đã đi qua abstraction `ITableStore` / Repository Pattern, có thể chuyển tầng lưu trữ AI & Vector sang **Supabase / PostgreSQL (`pgvector`)** mà không phải sửa bất kỳ Agent hay UI nào.

---

## 4. Kiểm toán Bảo mật, Đăng nhập, RBAC, QL-01 & Snapshot (Bước 4–8)

### 4.1. Đăng nhập Google OAuth (`src/auth.ts`, `src/lib/services/auth-service.ts`)
- Bất kỳ tài khoản Google nào đều có thể đăng nhập; tài khoản mới tự động nhận vai trò mặc định không có quyền Admin (`BOOTSTRAP_SUPER_ADMIN_EMAIL` chỉ dành cho email Super Admin do quản trị cấu hình).
- Tài khoản `SUSPENDED` / `DISABLED` bị chặn ngay tại `assertActiveActor()` trên mọi request.
- **Điểm cần giữ nguyên:** Tuyệt đối không thay đổi luồng `signIn` / `jwt` / `session` của `src/auth.ts`.

### 4.2. Phân quyền RBAC 3 lớp (`src/lib/rbac/authorization.ts`)
- **Lớp 1:** 6 vai trò (`SUPER_ADMIN`, `EDUCATION_ADMIN`, `PRIEST_APPROVER`, `SENIOR_LEADER_APPROVER`, `TEACHER_LEADER`, `VIEWER`).
- **Lớp 2:** 65 quyền nguyên tử (`module:action`).
- **Lớp 3:** Phạm vi dữ liệu `UserScopes` (`ALL`, `CLASS`, `SUBJECT`, `CONTENT_GROUP`, cờ `can_approve`).
- **Điểm cần mở rộng cho AI:** Bổ sung module quyền mới `"ai"` và `"knowledge"` vào `ModuleCode` & `Permissions` (tương thích ngược: `SUPER_ADMIN` tự có toàn quyền; các vai trò khác được gán quyền AI rõ ràng theo Phần 8 Master Prompt).

### 4.3. Quy trình Phê duyệt QL-01 & Versioning (`approval-service.ts`, `question-service.ts`)
Các bất biến (Hard Invariants) hiện đang được khóa chặt ở backend:
1. **INV-01:** Đề thi chính thức CHỈ lấy câu hỏi `status === "APPROVED"` và có `approved_version_id` hợp lệ.
2. **INV-02:** Câu hỏi mới (kể cả import hàng loạt) KHÔNG bao giờ tự thành `APPROVED` (mặc định `DRAFT` hoặc `PENDING`).
3. **INV-03:** Người tạo KHÔNG được tự phê duyệt (`assertNotSelfApproval`).
4. **INV-04:** Nội dung `DOCTRINE`, `BIBLE`, `THEOLOGY` bắt buộc đi qua 2 cấp duyệt (Bước 2: `PRIEST_APPROVER`).
5. **INV-05:** Sửa câu hỏi đã `APPROVED` sẽ tạo `QuestionVersion` mới, **giữ nguyên `approved_version_id` cũ** cho tới khi phiên bản mới được phê duyệt lại.
6. **INV-06:** `ActivityLogs` và `QuestionApprovals` là bảng chỉ thêm mới (`IMMUTABLE_SHEETS`), không cho phép sửa/xóa.

**Cam kết tương thích với AI:**
- Lớp **AI Approval Guard** (code backend cứng, không chỉ dựa vào prompt) sẽ:
  - Khóa cứng mọi Agent AI: không bao giờ gọi `reviewSubmission()`, không bao giờ ghi trực tiếp `status = "APPROVED"`, không bao giờ sửa `QuestionVersion` đã duyệt.
  - Mọi câu hỏi do **Agent 01 (AI Question Creator)** tạo ra khi lưu vào hệ thống **bắt buộc đi qua `createQuestion()` ở trạng thái `DRAFT`** (người dùng tự rà soát rồi bấm gửi duyệt).
  - Trạng thái đánh giá của **Agent 02 (AI Question Reviewer)** (`PASS` / `WARNING` / `FAIL` / `NEEDS_HUMAN_REVIEW`) được lưu ở bảng riêng `AI_Reviews`, **tách biệt hoàn toàn** với 6 trạng thái QL-01 (`DRAFT`, `PENDING`, `APPROVED`, `REJECTED`, `REVISION_REQUIRED`, `ARCHIVED`).

### 4.4. Quy trình Tạo đề & Snapshot (`exam-generator-service.ts`, `snapshot-factory.ts`)
- Hiện đã hỗ trợ `AUTO`, `MANUAL`, `HYBRID`, sinh nhiều mã đề (`001`, `002`, `003`...), lưu `FrozenQuestionSnapshot` trong `ExamQuestions.question_snapshot_json`, và khóa đề (`is_locked`).
- **Agent 06 (AI Exam Builder)** sẽ chỉ đóng vai trò đề xuất ma trận (`ExamBlueprint` ở trạng thái `DRAFT`) và đề xuất bộ câu hỏi từ **duy nhất tập `officialPool` (`APPROVED`)**, sau đó gọi lại chính `ExamGeneratorService` để đảm bảo Snapshot bất biến 100%.

### 4.5. Quan hệ phân cấp Ngành → Lớp (`DepartmentClassService`)
- Mọi form và API liên quan đến Lớp đều bắt buộc đi qua `DepartmentClassSelector` (frontend) và `departmentClassService.assertValidDepartmentClass()` (backend).
- **Agent 01, Agent 03, Agent 06** bắt buộc đọc danh sách Ngành/Lớp thật từ `classesRepo`, dùng `DepartmentClassSelector` trên giao diện AI Center, và không tự bịa tên lớp hoặc mã lớp mới.

---

## 5. Đối chiếu Chức năng Hiện có vs Chức năng AI cần bổ sung (Bước 9–10)

### 5.1. Chức năng đã có (GIỮ NGUYÊN 100%)
- Đăng nhập Google OAuth + Hồ sơ cá nhân + Quản lý Tài khoản & RBAC.
- Quản lý Ngành → Lớp, Môn học, Năm học/Học kỳ/Bài học/Chủ đề, Đề cương.
- Ngân hàng câu hỏi (9 loại câu hỏi, tạo/sửa/versioning/lưu trữ/khôi phục, nhập Excel hàng loạt).
- Trung tâm Phê duyệt QL-01 (1 cấp & 2 cấp của Cha).
- Quản lý Ma trận Đề thi (Tạo / Sửa / Xóa / Kiểm tra tự động / Xác nhận).
- Tạo Đề thi Wizard 4 bước, Biên tập Đề thi 2 cột, Kiểm tra định dạng A4, Xuất DOCX/PDF/In A4 (header Giáo xứ Gò Vấp).
- 8 Báo cáo quản trị + Xuất Excel + Sao lưu 29 bảng SHA-256 + Nhật ký Hệ thống tiếng Việt + Lời Chúa mỗi ngày + Logo ChurchGV.

### 5.2. Chức năng AI cần bổ sung mới

| Thành phần | Hiện trạng | Cần bổ sung |
|---|---|---|
| **AI Core Engine** | Chỉ có `AiAssistantService` đơn giản (3 hàm) | Orchestrator, Provider Manager (Gemini + OpenAI-ready + Fallback), Prompt Manager (có versioning & tách biệt System/Context/User), Permission & Approval Guard, Job Queue/Tracker, Cost & Quota Manager, AI Audit Logger, Output Validator, Prompt Injection Filter |
| **8 AI Agents** | Mới có 1 phần của Agent 01, 02, 06 | Đủ 8 Agents chuyên biệt: (1) Question Creator, (2) Question Reviewer, (3) Duplicate Detector & Classifier, (4) Bible & Church Knowledge, (5) Document Reader (PDF/DOCX/TXT/Ảnh OCR), (6) Exam Builder, (7) AI Analytics, (8) Learning Assistant & Governance |
| **Church Knowledge Base (RAG)** | Chưa có | Quản lý tài liệu chính thức (Upload, Version, Duyệt/Từ chối/Lưu trữ), tách đoạn (Chunking), truy hồi ngữ nghĩa + từ khóa (Hybrid RAG), trích dẫn nguồn bắt buộc, chống hallucination |
| **AI Center UI** | Chưa có menu riêng (chỉ có 1 khung nhỏ ở trang Reports) | Khu vực `/ai-center` hoàn chỉnh (Dashboard, Chat Copilot, Question Creator, Reviewer, Bible Assistant, Exam Builder, Document Manager, Analytics, Prompt/Settings, AI Audit & Cost) — đồng bộ Design System Royal Blue, responsive desktop & mobile, 100% tiếng Việt không lộ code |
| **Database AI** | 0 bảng AI chuyên biệt | Bổ sung nhóm bảng `AI_*` (thiết kế tinh gọn, tương thích cả Google Sheets và PostgreSQL sau này) |
| **REST APIs AI** | Chỉ có 1 route `/api/ai/assist` | Đầy đủ bộ API REST chuẩn hóa `/api/ai/*` (giữ nguyên `/api/ai/assist` để không vỡ tương thích ngược) |

---

## 6. Thiết kế Database mở rộng & Chiến lược Migration

### 6.1. Nhóm bảng AI đề xuất thêm vào `SHEET_NAMES` (từ 29 → 41 bảng tinh gọn)

Để tránh phân mảnh quá mức trên Google Sheets (tránh chạm rate limit), nhóm 15 bảng trong Master Prompt được ánh xạ gọn, đủ đầy 100% chức năng:

| # | Tên bảng mới | Mục đích |
|---|---|---|
| 30 | `AI_Configs` | Cấu hình provider, model, hạn mức chi phí ngày/tháng, bật/tắt từng Agent |
| 31 | `AI_Prompts` | Quản lý prompt có phiên bản (`DRAFT`/`ACTIVE`/`ARCHIVED`), lịch sử test & rollback |
| 32 | `AI_Jobs` | Theo dõi tác vụ AI (`QUEUED`/`PROCESSING`/`COMPLETED`/`FAILED`/`CANCELLED`), idempotency key, retry count |
| 33 | `AI_Results` | Lưu kết quả đầu ra có cấu trúc của các Agent (liên kết `job_id`) |
| 34 | `AI_Reviews` | Báo cáo chấm điểm chất lượng câu hỏi của Agent 02 (`PASS`/`WARNING`/`FAIL`/`NEEDS_HUMAN_REVIEW`) — tách biệt QL-01 |
| 35 | `AI_Usage_Logs` | Theo dõi `input_tokens`, `output_tokens`, `estimated_cost_usd`, latency theo User/Agent/Ngày |
| 36 | `AI_Audit_Logs` | Nhật ký AI riêng (chỉ thêm mới — append-only, không bao giờ lưu API key hay PII trẻ em) |
| 37 | `AI_Documents` | Metadata tài liệu kho tri thức Hội Thánh (`DRAFT`/`PENDING`/`APPROVED`/`REJECTED`/`ARCHIVED`, access scope) |
| 38 | `AI_Document_Versions` | Lịch sử phiên bản tài liệu & nguồn gốc |
| 39 | `AI_Document_Chunks` | Các đoạn văn bản đã tách kèm số trang/chương/trích dẫn Kinh Thánh + vector rút gọn phục vụ RAG |
| 40 | `AI_Feedback` | Phản hồi của giáo viên về kết quả AI (chỉ phục vụ đánh giá, không tự sửa tri thức chính thức) |
| 41 | `AI_Conversations` | Lịch sử hội thoại AI Copilot theo người dùng & Agent |

> **Ghi chú:** Các bảng cũ (`Questions`, `QuestionVersions`, `QuestionApprovals`, `Exams`, `ExamQuestions`, `Users`, `Roles`, `Permissions`) **KHÔNG thay đổi cột hiện có**, đảm bảo 100% dữ liệu đang chạy trên Google Sheets không bị lệch cột.

### 6.2. Kế hoạch Migration an toàn
1. Cập nhật `SHEET_NAMES` và `SHEET_HEADERS` trong `src/lib/db/schema.ts` (chỉ **append** tên bảng mới vào cuối danh sách).
2. Chạy lại lệnh idempotent `npm.cmd run sheets:init` — script chỉ tạo các tab chưa tồn tại và nạp cấu hình/prompt mặc định cho các tab mới, **không đụng vào 29 tab cũ**.
3. Seed thêm quyền cho module `"ai"` và `"knowledge"` vào `Permissions` và `RolePermissions` (chỉ thêm dòng chưa có).

---

## 7. Đánh giá Rủi ro & Kế hoạch Rollback

### 7.1. Các rủi ro chính và biện pháp phòng ngừa

| Rủi ro | Mức độ | Biện pháp xử lý |
|---|---|---|
| **AI vượt quyền hoặc tự duyệt QL-01** | Rất cao | Khóa cứng ở `AiApprovalGuard` (backend): không import hàm duyệt vào AI Core; mọi lệnh tạo câu hỏi chỉ cho phép `status = "DRAFT"`. Viết test tự động `AI-AT-016`, `AI-AT-017`, `AI-AT-018`. |
| **Prompt Injection qua tài liệu upload** | Cao | Tách rạch ròi `systemInstruction` của Gemini API với khối dữ liệu `<UNTRUSTED_DOCUMENT_CONTENT>` và bộ lọc sanitize đầu vào. Viết test `AI-AT-020`. |
| **AI bịa trích dẫn Kinh Thánh (Hallucination)** | Cao | Bắt buộc Agent 04 chỉ kết luận từ `AI_Document_Chunks` thuộc tài liệu `APPROVED`; nếu không tìm thấy chunk đạt ngưỡng tương đồng, trả về từ chối có kiểm soát (`INSUFFICIENT_EVIDENCE`). Viết test `AI-AT-008`. |
| **Google Sheets Rate Limit (60 req/phút)** | Trung bình | Gom thao tác đọc bằng `getMany()`, cache bảng cấu hình/prompt/chunks trong bộ nhớ (TTL 60s), ghi `AI_Usage_Logs` bất đồng bộ hợp lý. |
| **Vercel Serverless Timeout** | Trung bình | Giới hạn số câu hỏi mỗi lần sinh (tối đa 10–15 câu/lần), chia chunk tài liệu hợp lý, cấu hình `AbortSignal.timeout()` và retry có giới hạn (`maxRetries = 2`). |
| **Lộ API Key Gemini / Chi phí tăng đột biến** | Cao | Chỉ dùng `GOOGLE_GENERATIVE_AI_API_KEY` phía server; không bao giờ log key; bật `AI_Cost_Manager` giới hạn token/request theo ngày & tháng cho từng User/Agent. |
| **Mất dữ liệu hoặc hỏng tính năng cũ** | Cao | Không sửa luồng cũ; chạy đủ 30 regression tests cũ + 25 AI tests mới trước mỗi lần push. |

### 7.2. Kế hoạch Rollback
1. **Tắt khẩn cấp tức thì (0 giây downtime):** Đặt biến môi trường `ENABLE_AI_CENTER="false"` trên Vercel (hoặc tắt từng Agent trong `AI_Configs`) → toàn bộ menu và API AI mới sẽ tự vô hiệu hóa trong khi toàn bộ hệ thống Ngân hàng câu hỏi & Đề thi cũ vẫn chạy 100% bình thường.
2. **Rollback mã nguồn:** Toàn bộ code AI mới nằm cô lập trong `src/modules/ai-core/`, `src/app/(dashboard)/ai-center/`, `src/components/ai-center/`, và `src/app/api/ai/*` → có thể `git revert` theo từng commit Phase sạch sẽ.
3. **Rollback dữ liệu:** 29 bảng cũ không bị thay đổi cấu trúc; trước mỗi Phase chạy tải bản sao lưu 29 bảng qua `/api/admin/backup`.

---

## 8. Lộ trình triển khai 6 Phase (Đề xuất thực hiện tuần tự)

| Phase | Phạm vi triển khai | Tiêu chí nghiệm thu trước khi sang Phase sau |
|---|---|---|
| **Phase 0 (Hiện tại)** | Audit toàn bộ codebase, QL-01, RBAC, DB, rủi ro & kế hoạch | Hoàn tất `AI_INTEGRATION_AUDIT.md`, người dùng phê duyệt kế hoạch |
| **Phase 1 – AI Core** | `AI_Configs`, `AI_Prompts`, `AI_Jobs`, `AI_Results`, `AI_Usage_Logs`, `AI_Audit_Logs`; Provider Manager (Gemini + Fallback); Orchestrator; Prompt Manager; Permission & Approval Guard; Cost/Quota Manager; Prompt Injection Filter; Khung giao diện **AI Center** (`/ai-center`) + tab Cài đặt & Nhật ký AI | Typecheck 0 lỗi, unit tests `AI-AT-016`..`AI-AT-024` PASS, 30 tests cũ PASS |
| **Phase 2 – Question Intelligence** | **Agent 01** (AI Question Creator theo Ngành → Lớp → Chủ đề → Lưu nháp `DRAFT`), **Agent 02** (AI Question Reviewer 8 tiêu chí + trạng thái `PASS/WARNING/FAIL/NEEDS_HUMAN_REVIEW`), **Agent 03** (Duplicate Detector & Smart Classifier) + UI & API | Tests `AI-AT-001`..`AI-AT-006` PASS, xác nhận 0 trường hợp tự duyệt QL-01 |
| **Phase 3 – Knowledge Intelligence (RAG)** | **Agent 05** (AI Document Reader: PDF/DOCX/TXT/Ảnh OCR + quản lý duyệt tài liệu), Church Knowledge Base (`AI_Documents`, `AI_Document_Versions`, `AI_Document_Chunks`), Hybrid RAG Engine, **Agent 04** (AI Bible & Church Knowledge có citation & từ chối khi thiếu nguồn) + UI & API | Tests `AI-AT-007`..`AI-AT-010`, `AI-AT-019` PASS |
| **Phase 4 – Exam Intelligence** | **Agent 06** (AI Exam Builder: đề xuất ma trận, chọn câu chỉ từ `APPROVED`, kiểm tra cân bằng đề, tạo nhiều phiên bản A/B/C/D, kiểm tra bất biến Snapshot) + UI & API | Tests `AI-AT-011`..`AI-AT-015` PASS |
| **Phase 5 – Analytics & Learning** | **Agent 07** (AI Analytics ngân hàng câu hỏi & kết quả), **Agent 08** (AI Learning Assistant & Governance: tóm tắt bài học, flashcard, đề ôn tập, Chat Copilot), AI Feedback & Cost Dashboard | Đủ 8 Agents hoạt động thực tế, kiểm thử quyền & bảo vệ dữ liệu học sinh |
| **Phase 6 – Production Hardening** | Full Security Test, Regression Test (`AI-AT-001`..`AI-AT-025` + 30 tests cũ), Performance Check, bộ tài liệu hoàn chỉnh (`AI_IMPLEMENTATION_REPORT.md`, `AI_API_DOCUMENTATION.md`, `AI_DATABASE_SCHEMA.md`, `AI_SECURITY_REPORT.md`, `AI_TEST_REPORT.md`, `AI_DEPLOYMENT_GUIDE.md`, `AI_CHANGELOG.md`) & Deploy Vercel | 100% tests PASS, 0 lỗi build, sẵn sàng vận hành thực tế |

---

## 9. Đề xuất bước tiếp theo

- **Phase 0 đã hoàn tất.** Chưa có bất kỳ dòng code nghiệp vụ hay dữ liệu production nào bị thay đổi.
- **Điều kiện cần để bật Gemini AI thật ở Phase 1:** Bạn cần chuẩn bị 1 khóa **`GOOGLE_GENERATIVE_AI_API_KEY`** (lấy miễn phí/trả phí tại https://aistudio.google.com/apikey) để thêm vào `.env.local` và Vercel Environment Variables *(khi chưa có key, hệ thống vẫn chạy an toàn với `HeuristicAiFallbackProvider` để kiểm thử đầy đủ luồng)*.
- Nếu bạn đồng ý với bản Audit và lộ trình 6 Phase trên, hãy xác nhận **"Đồng ý, triển khai Phase 1"** để tôi bắt đầu xây dựng **Phase 1 – AI Core Engine**.

