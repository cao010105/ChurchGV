# TÀI LIỆU KIẾN TRÚC KỸ THUẬT (TECHNICAL ARCHITECTURE DOCUMENT)
## Hệ thống Ngân hàng Câu hỏi & Tạo Đề thi Nhà thờ (CHURCH EXAM SYSTEM)

---

## 1. Tổng quan Kiến trúc 8 Lớp (Layered Architecture)

Hệ thống được thiết kế theo kiến trúc **Modular Monolith** trên nền **Next.js (App Router) + TypeScript**, tách biệt nghiêm ngặt thành 8 lớp để đảm bảo bảo mật phía máy chủ và khả năng chuyển đổi cơ sở dữ liệu từ **Google Sheets** sang **PostgreSQL/Supabase** mà không phải viết lại nghiệp vụ.

```mermaid
flowchart TB
    subgraph L1["1. Presentation Layer (Next.js App Router + Tailwind + shadcn/ui)"]
        UI[Dashboard, Question Bank, Approval Center, Exam Editor, Print Layout]
    end

    subgraph L2["2. Authentication Layer"]
        AUTH[Google OAuth 2.0 + HTTP-only Session / Middleware]
    end

    subgraph L3["3. Authorization Layer (Server-side RBAC + Data Scope)"]
        RBAC[Permission Guard + Scope Filter + Anti-Self-Approval Guard]
    end

    subgraph L4["4. Business Logic Layer (Domain Services)"]
        SVC_Q[Question & Versioning Service]
        SVC_A[QL-01 Approval Engine]
        SVC_E[Exam Generator, Shuffler & Validator]
        SVC_X[DOCX / PDF Export Service]
    end

    subgraph L7["7. AI Integration Layer"]
        AI[AI Guardrail Proxy: Gemini / OpenAI Provider]
    end

    subgraph L8["8. Audit Layer"]
        AUDIT[Immutable Audit Logger & Notification Dispatcher]
    end

    subgraph L5["5. Data Access Layer (Repository Pattern)"]
        REPO[Repository Interfaces]
        SHEETS[Google Sheets Adapter - Phase 1]
        PG[PostgreSQL / Supabase Adapter - Future]
    end

    subgraph L6["6. Storage Layer"]
        DRIVE[Google Drive Adapter / S3-R2 Adapter]
    end

    UI --> AUTH --> RBAC
    RBAC --> SVC_Q & SVC_A & SVC_E & SVC_X
    SVC_Q & SVC_A & SVC_E --> AI
    SVC_Q & SVC_A & SVC_E & SVC_X --> AUDIT
    SVC_Q & SVC_A & SVC_E & SVC_X & AUDIT --> REPO
    REPO --> SHEETS
    REPO -.-> PG
    SVC_Q & SVC_X --> DRIVE
```

---

## 2. Lựa chọn Công nghệ (Tech Stack) & Lý do

| Thành phần | Công nghệ lựa chọn | Lý do kỹ thuật & Ghi chú |
|---|---|---|
| **Framework** | Next.js 15+ (App Router), React 19, TypeScript (strict) | Hỗ trợ Server Components, Server Actions và API Routes đồng nhất; tối ưu SEO/Performance và deploy native trên Vercel. |
| **UI & Styling** | Tailwind CSS + shadcn/ui + Lucide Icons | Giao diện chuyên nghiệp, sạch sẽ, dễ tùy biến component (DataTable, Dialog, Sheet, Command, Form) và hỗ trợ tốt accessibility. |
| **Validation** | Zod + React Hook Form | Dùng chung schema Zod cho cả form client và kiểm tra dữ liệu đầu vào ở server (chống injection/payload bẩn). |
| **Authentication** | **Auth.js (NextAuth v5) + Google OAuth** *(hoặc Firebase Auth nếu user yêu cầu)* | Quản lý session JWT mã hóa trong HTTP-only Cookie ở server-side; không lộ credentials ra client; tích hợp trực tiếp với bảng `Users` & RBAC. |
| **Database (Giai đoạn 1)** | **Google Sheets API v4** (`googleapis`) qua Service Account | Chi phí 0đ, Ban Giáo lý dễ theo dõi sao lưu; truy cập 100% ở backend qua `GoogleSheetsClient` có cache + retry + rate-limit handling. |
| **Database (Mở rộng)** | **PostgreSQL / Supabase** (Prisma hoặc Drizzle ORM) | Nhờ Repository Pattern, chỉ cần viết bộ Adapter triển khai cùng interface `I*Repository` và đổi biến môi trường `DB_PROVIDER=postgres`. |
| **File Storage** | **Google Drive API v3** (qua Service Account) | Đồng bộ hệ sinh thái Google; ảnh câu hỏi và file export lưu theo thư mục phân cấp, trả về qua API proxy có xác thực. |
| **Import Excel/CSV** | `exceljs` hoặc `xlsx` (SheetJS) + `papaparse` | Đọc/ghi file `.xlsx` có template chuẩn và validate từng dòng ở backend. |
| **Xuất Word (DOCX)** | `docx` (v8+) | Tạo file `.docx` chuẩn OOXML: hỗ trợ header/footer, số trang, logo, ảnh inline, bảng biểu, căn lề A4, mở ổn định trên Microsoft Word. |
| **Xuất PDF & In** | `@react-pdf/renderer` (nhúng font tiếng Việt) + CSS `@media print` | Chạy nhẹ trên Vercel Serverless (không vượt giới hạn 50MB như Puppeteer/Chromium), không bao giờ lỗi font tiếng Việt. |
| **AI Integration** | Vercel AI SDK (`ai`) + `@ai-sdk/google` (Gemini) / `@ai-sdk/openai` | Chuẩn hóa gọi AI ở backend, hỗ trợ structured output (Zod schema), dễ thay đổi model, kiểm soát quota và prompt guardrails tập trung. |
| **Testing** | Vitest (Unit/Integration) + Playwright (E2E) | Chạy nhanh, hỗ trợ TypeScript native, kiểm thử chặt chẽ RBAC, QL-01, Exam Generator và luồng UI thực tế. |
| **Hosting** | Vercel | Tích hợp CI/CD từ Git, quản lý biến môi trường an toàn, hỗ trợ Edge/Node.js runtime. |

---

## 3. Chiến lược Kỹ thuật cho Google Sheets Data Access Layer

Vì Google Sheets API có giới hạn tốc độ (**60 read requests / phút / user** và **60 write requests / phút / user**), Data Access Layer phải được thiết kế chuyên nghiệp để tránh lỗi `429 Too Many Requests` và đảm bảo tính toàn vẹn dữ liệu:

1. **Khóa chính độc lập với số dòng:**
   - Mọi bản ghi dùng **ULID** (ví dụ: `qst_01JFX...`, `usr_01JFX...`) lưu ở cột `id`. Tuyệt đối không dùng số hàng (row index) làm khóa ngoại.
2. **In-Memory / Short-TTL Cache & Batch Read:**
   - Sử dụng `spreadsheets.values.batchGet` để đọc nhiều bảng cấu hình ít thay đổi (`Roles`, `Permissions`, `RolePermissions`, `Classes`, `Subjects`, `ApprovalPolicies`, `SystemSettings`) trong 1 request duy nhất và cache TTL 30–60 giây (tự invalidate khi có thao tác ghi).
3. **Optimistic Concurrency & Retry với Exponential Backoff:**
   - Khi cập nhật bản ghi, kiểm tra `updated_at` hoặc `version` để tránh ghi đè đồng thời (race condition).
   - Tự động retry với exponential backoff khi gặp lỗi tạm thời `429` hoặc `503`.
4. **Serialization chuẩn hóa:**
   - Các trường phức tạp (JSON cấu trúc câu hỏi, snapshot đề thi, danh sách đáp án) được serialize thành JSON string hợp lệ và validate qua Zod khi đọc/ghi.
   - Cơ chế chống **CSV/Formula Injection** trên Google Sheets: mọi chuỗi người dùng nhập bắt đầu bằng `=`, `+`, `-`, `@` được lưu dưới dạng `USER_ENTERED` -> chuyển sang chế độ **`RAW`** (`valueInputOption: 'RAW'`) khi gọi Google Sheets API để ngăn thực thi công thức độc hại.
5. **Giao diện Repository trừu tượng (Migration-Ready):**
   ```ts
   export interface IQuestionRepository {
     findById(id: string): Promise<QuestionRecord | null>;
     findApprovedForExam(filter: ExamQuestionQuery): Promise<ApprovedQuestionView[]>;
     create(input: CreateQuestionInput): Promise<QuestionRecord>;
     updateStatus(id: string, status: QuestionStatus, actorId: string): Promise<void>;
   }
   ```
   Tầng Business Logic chỉ gọi `repositories.questions`, hoàn toàn không biết bên dưới là Google Sheets hay PostgreSQL.

---

## 4. Kiến trúc Bảo mật (Security Architecture)

1. **Quản lý bí mật (Secrets Management):**
   - Toàn bộ `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY`, `GOOGLE_CLIENT_SECRET`, `AUTH_SECRET`, `AI_API_KEY` chỉ tồn tại ở Server Environment Variables (`.env.local` / Vercel Secrets), không có tiền tố `NEXT_PUBLIC_`.
2. **Xác thực & Phiên làm việc:**
   - Không lưu mật khẩu người dùng.
   - Cookie phiên cấu hình `HttpOnly`, `Secure` (production), `SameSite=Lax`.
   - Kiểm tra lại trạng thái `User.status === 'ACTIVE'` ở backend để thu hồi quyền ngay lập tức nếu Admin khóa tài khoản (`SUSPENDED` / `DISABLED`).
3. **Kiểm tra quyền Backend (Defense in Depth):**
   - Mọi API Route và Server Action đều bắt buộc đi qua hàm wrapper `withAuthorization({ module, action, scopeResolver })`.
   - Không bao giờ tin tưởng `userId`, `role`, hay `status` gửi từ client payload.
4. **Chống tấn công Web phổ biến:**
   - **XSS:** Sanitize nội dung rich-text/HTML (dùng `DOMPurify` / `sanitize-html` với whitelist thẻ an toàn).
   - **CSRF:** Next.js Server Actions có sẵn Origin/Host validation; API Routes kiểm tra session cookie + Origin header.
   - **Rate Limiting:** Áp dụng rate limiter cho các API nhạy cảm (Login callback, AI endpoints, Bulk Import, Exam Export).
   - **File Upload Security:** Kiểm tra MIME type + magic bytes, giới hạn dung lượng ảnh (ví dụ ≤ 5MB), file Excel ≤ 10MB, đổi tên file bằng ULID khi lưu Google Drive.
5. **Sao lưu & Khôi phục:**
   - Chức năng Backup trong trang Quản trị xuất toàn bộ 29 sheets thành gói JSON/XLSX nén (kèm checksum & timestamp) lưu vào thư mục Backup trên Google Drive hoặc tải về máy Super Admin.

---

## 5. Cấu trúc Thư mục Dự án (Project Structure)

```text
NHCH_ChurchGV/
├── docs/                           # Tài liệu thiết kế (SRS, Architecture, DB, RBAC, UI/UX)
├── public/                         # Logo mặc định, fonts tiếng Việt cho PDF
├── src/
│   ├── app/                        # Next.js App Router (Presentation + API Routes)
│   │   ├── (auth)/
│   │   │   ├── login/              # Trang đăng nhập Google + Chính sách + Điều khoản
│   │   │   └── pending-approval/   # Trang thông báo chờ Admin cấp quyền
│   │   ├── (dashboard)/            # Layout Dashboard có Sidebar 15 mục theo quyền
│   │   │   ├── page.tsx            # 1. Tổng quan
│   │   │   ├── questions/          # 2. Ngân hàng câu hỏi & Import Excel
│   │   │   ├── my-questions/       # 3. Câu hỏi của tôi
│   │   │   ├── approvals/          # 4. Approval Center (QL-01)
│   │   │   ├── classes/            # 5. Lớp học
│   │   │   ├── subjects/           # 6. Môn học
│   │   │   ├── curriculum/         # 7. Chương trình học (Năm học, Học kỳ, Bài học, Chủ đề)
│   │   │   ├── outlines/           # 8. Đề cương
│   │   │   ├── blueprints/         # 9. Ma trận đề thi
│   │   │   ├── exams/
│   │   │   │   ├── create/         # 10. Tạo đề thi
│   │   │   │   ├── [id]/editor/    # Biên tập 2 cột & Exam Validator
│   │   │   │   ├── [id]/print/     # Print Layout chuyên dụng (không có sidebar)
│   │   │   │   └── page.tsx        # 11. Quản lý đề thi
│   │   │   ├── reports/            # 12. Báo cáo & Xuất Excel/PDF
│   │   │   ├── audit-logs/         # 13. Nhật ký hệ thống
│   │   │   ├── admin/              # 14. Quản trị (Users, Roles, Scopes, Policies, Backup)
│   │   │   └── settings/           # 15. Cài đặt hệ thống & Mẫu đề thi & AI
│   │   └── api/                    # REST API Routes (Auth, Export DOCX/PDF, Upload, AI, Health)
│   ├── components/                 # UI Components (shadcn/ui + domain components)
│   │   ├── ui/                     # Base shadcn components
│   │   ├── layout/                 # Sidebar, Topbar, Breadcrumbs, Empty/Loading/Error states
│   │   ├── questions/              # QuestionForm (9 types), QuestionPreview, BulkImport
│   │   ├── approvals/              # ApprovalDrawer, DiffViewer, ReviewActions
│   │   └── exams/                  # MatrixEditor, ExamEditorSplitView, PrintPaperA4
│   ├── lib/
│   │   ├── auth/                   # Auth.js config, session helpers
│   │   ├── rbac/                   # Permission checker, Scope resolver, Policy evaluator
│   │   ├── db/
│   │   │   ├── interfaces/         # Repository interfaces (29 entities)
│   │   │   ├── sheets/             # Google Sheets client, cache, schema mappers, adapters
│   │   │   └── index.ts            # Repository factory (switches sheets / postgres)
│   │   ├── storage/                # Google Drive adapter
│   │   ├── services/               # Business Logic Layer (Question, Approval, Exam, Export, Backup)
│   │   ├── validators/             # Zod schemas + Exam Content/Format Validator
│   │   ├── ai/                     # AI provider abstraction + guardrails + prompts
│   │   └── audit/                  # AuditLogger & NotificationService
│   └── types/                      # Shared TypeScript types & enums
├── tests/
│   ├── unit/                       # RBAC, QL-01 state machine, Exam Generator, Shuffler, Validator
│   ├── integration/                # API Routes & Repository contract tests
│   └── e2e/                        # Playwright E2E flows
├── .env.example                    # Danh sách biến môi trường mẫu
└── package.json
```

---

## 6. Chiến lược Kiểm thử & Triển khai Vercel

- **Unit Tests (Vitest):** Bắt buộc đạt độ phủ cao cho:
  - Ma trận phân quyền RBAC + Data Scope + chống tự duyệt.
  - Máy trạng thái QL-01 (chuyển trạng thái hợp lệ/không hợp lệ, duyệt 2 cấp của Cha, tạo phiên bản mới khi sửa câu đã duyệt).
  - Bộ máy tạo đề thi (lọc `APPROVED`, báo thiếu chính xác theo chủ đề/độ khó/loại, trộn nhiều mã đề khớp đáp án đúng, bất biến snapshot).
  - Exam Validator (12 lỗi nội dung & kiểm tra định dạng).
- **Integration Tests:** Kiểm thử API routes với các token giả lập từng vai trò (Giáo viên gọi API duyệt -> phải trả `403 Forbidden`; Viewer gọi API tạo -> `403`).
- **E2E Tests (Playwright):** Kiểm thử toàn trình đăng nhập, tạo câu hỏi → duyệt → tạo đề → biên tập → xuất DOCX/PDF.
- **Triển khai Vercel:** Hỗ trợ preview deployments cho từng giai đoạn, cấu hình biến môi trường chuẩn, và script `npm run sheets:init` tự động khởi tạo đủ 29 tabs + header + dữ liệu mẫu (Roles, Permissions, 5 Ngành mặc định) trên Google Spreadsheet mới.

