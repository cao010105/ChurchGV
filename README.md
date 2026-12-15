# CHURCH EXAM SYSTEM – Hệ thống Ngân hàng Câu hỏi & Tạo Đề thi Nhà thờ

> **Trạng thái hiện tại:** Hoàn thành **Giai đoạn 1 – Nền tảng** (Next.js App Router + TypeScript + Tailwind CSS, Google OAuth với Auth.js v5, RBAC + Data Scope phía máy chủ, Data Access Layer 29 bảng Google Sheets, Quản lý Tài khoản, Ngành → Lớp, Môn học, Audit Log và kiểm thử tự động).

---

## 1. Tài liệu Kiến trúc & Nghiệp vụ
- [01-SRS.md](./docs/01-SRS.md) – Đặc tả nghiệp vụ, luồng QL-01, Tạo đề & Snapshot.
- [02-ARCHITECTURE.md](./docs/02-ARCHITECTURE.md) – Kiến trúc 8 lớp, chiến lược Google Sheets & bảo mật.
- [03-DATABASE-SCHEMA.md](./docs/03-DATABASE-SCHEMA.md) – Sơ đồ ERD & 29 bảng chuẩn.
- [04-RBAC-AND-SECURITY.md](./docs/04-RBAC-AND-SECURITY.md) – Ma trận 6 vai trò × 11 quyền & Data Scope.
- [05-UI-UX-AND-ROADMAP.md](./docs/05-UI-UX-AND-ROADMAP.md) – Giao diện & Lộ trình 6 giai đoạn.

---

## 2. Hướng dẫn Cài đặt & Chạy Cục bộ

```bash
npm install
copy .env.example .env.local
```

Điền các biến môi trường trong `.env.local`, sau đó chạy:

```bash
# Khởi tạo 29 tabs + dữ liệu mẫu trên Google Sheets (chỉ cần chạy 1 lần)
npm run sheets:init

# Chạy kiểm thử tự động (Vitest)
npm test

# Chạy máy chủ phát triển
npm run dev
```

---

## 3. Hướng dẫn Cấu hình Google OAuth 2.0 (Không cần Firebase)

1. Truy cập [Google Cloud Console](https://console.cloud.google.com/) → tạo Project mới (ví dụ: `church-exam-system`).
2. Vào **APIs & Services → OAuth consent screen**:
   - Chọn **External**, điền tên ứng dụng, email hỗ trợ và lưu.
3. Vào **APIs & Services → Credentials → Create Credentials → OAuth client ID**:
   - Application type: **Web application**.
   - **Authorized redirect URIs**:
     - Local: `http://localhost:3000/api/auth/callback/google`
     - Production (Vercel): `https://<your-domain>.vercel.app/api/auth/callback/google`
4. Copy **Client ID** và **Client Secret** vào `GOOGLE_CLIENT_ID` và `GOOGLE_CLIENT_SECRET` trong `.env.local`.

---

## 4. Hướng dẫn Kết nối Google Sheets (29 bảng)

1. Trong cùng Google Cloud Project, bật **Google Sheets API** và **Google Drive API**.
2. Vào **IAM & Admin → Service Accounts → Create Service Account** (ví dụ: `church-exam-bot`).
3. Tạo Key dạng **JSON**, lấy 2 giá trị:
   - `client_email` → `GOOGLE_SERVICE_ACCOUNT_EMAIL`
   - `private_key` → `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` (giữ nguyên `\n` trên 1 dòng).
4. Tạo một **Google Spreadsheet** trống, nhấn **Share (Chia sẻ)** với quyền **Editor** cho địa chỉ `client_email` của Service Account.
5. Lấy `SPREADSHEET_ID` từ URL (`https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/edit`) dán vào `GOOGLE_SHEETS_SPREADSHEET_ID`.
6. Chạy `npm run sheets:init` để hệ thống tự tạo đủ **29 tabs** cùng dữ liệu khởi tạo (6 Vai trò, bảng Quyền, 5 Ngành mặc định, Chính sách duyệt QL-01, Cài đặt).

### Cách thêm tài khoản Admin đầu tiên vào DB
- **Cách 1 (Thêm trực tiếp vào Google Sheets):**
  1. Đăng nhập lần đầu bằng tài khoản Google của bạn (hệ thống tự tạo dòng trong sheet `Users` với vai trò mặc định `TEACHER_LEADER`).
  2. Mở sheet `UserRoles`, tìm dòng có `user_id` tương ứng và đổi cột `role_id` thành `rol_super_admin`.
- **Cách 2 (Tự động qua biến môi trường):**
  - Điền email của bạn vào `BOOTSTRAP_SUPER_ADMIN_EMAIL` trước khi đăng nhập lần đầu, sau đó có thể xóa biến này đi.

---

## 5. Hướng dẫn Triển khai lên Vercel

1. Đẩy mã nguồn lên GitHub / GitLab.
2. Import dự án trên [Vercel](https://vercel.com/).
3. Trong **Project Settings → Environment Variables**, thêm toàn bộ các biến từ `.env.example` (đặt `NEXTAUTH_URL` bằng domain Vercel của bạn).
4. Cập nhật **Authorized redirect URI** trong Google Cloud OAuth thêm `https://<domain-cua-ban>/api/auth/callback/google`.
5. Nhấn **Deploy** và kiểm tra endpoint `/api/health`.

