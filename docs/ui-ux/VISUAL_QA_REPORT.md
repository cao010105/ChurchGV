# VISUAL QA REPORT – CHURCH EXAM SYSTEM

## 1. Kết quả Kiểm chứng Tự động (Code, Typecheck & Tests)
- **TypeScript Strict (`npm run typecheck`):** PASSED (0 lỗi).
- **Regression Tests (`npm test`):** PASSED (7/7 files, 25/25 test cases).
- **Dev Server Live:** Đang chạy tại `http://localhost:3000`.

## 2. Kiểm tra Trực quan bằng Trình duyệt Tự động (Chrome DevTools)
- **Trạng thái kết nối Chrome Automation:** Bị chặn trên máy hiện tại do Google Chrome chưa bật Remote Debugging (`Could not find DevToolsActivePort at C:\Users\Maria Phuong\AppData\Local\Google\Chrome\User Data\DevToolsActivePort`).
- **Hướng dẫn kích hoạt nếu muốn chạy chụp ảnh tự động:**
  1. Mở Chrome và truy cập `chrome://inspect/#remote-debugging` để bật remote debugging.
  2. Sau khi bật, chạy lại kiểm thử Visual QA để tự động chụp ảnh ở các breakpoint `375px`, `768px`, `1280px`, `1440px`.

## 3. Danh sách Trang Sẵn sàng Kiểm tra Thủ công tại `http://localhost:3000`
- `/login`, `/` (Dashboard), `/classes`, `/subjects`, `/curriculum`, `/outlines`, `/questions`, `/my-questions`, `/approvals`, `/blueprints`, `/exams/create` (4-Step Wizard), `/exams`, `/exams/[id]/editor` (2-column A4), `/exams/[id]/print` (Print Layout A4), `/reports`, `/audit-logs`, `/admin`, `/profile`, `/settings`.

