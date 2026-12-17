# AI DEPLOYMENT & ROLLBACK GUIDE — CHURCH GV

---

## 1. Bước 1: Đồng bộ 12 bảng AI mới lên Google Sheets Production
Chạy lệnh sau tại thư mục dự án trên máy của bạn (an toàn 100%, chỉ tạo 12 tab mới và thêm quyền `ai`/`knowledge`, **không sửa/xóa 29 tab cũ**):

```powershell
npm.cmd run sheets:init
```

## 2. Bước 2: Cấu hình Khóa Gemini API trên Vercel (Khuyến nghị)
1. Lấy khóa API Gemini tại https://aistudio.google.com/apikey.
2. Vào **Vercel → project `church-gv` → Settings → Environment Variables**:
   - Thêm biến: `GOOGLE_GENERATIVE_AI_API_KEY` = `AIza...` *(không thêm `NEXT_PUBLIC_` để giữ bí mật hoàn toàn phía server)*.
   - Thêm biến (tùy chọn): `ENABLE_AI_CENTER` = `true`.
3. Lưu và bấm **Redeploy** (hoặc chờ tự động deploy sau khi `git push`).

*(Nếu chưa gắn `GOOGLE_GENERATIVE_AI_API_KEY`, hệ thống vẫn chạy ổn định ở chế độ dự phòng nội bộ và không gây lỗi.)*

## 3. Bước 3: Kiểm tra sau khi Deploy (`https://church-gv.vercel.app`)
1. Đăng nhập bằng tài khoản Google Super Admin → mở menu **Trung tâm AI** (`/ai-center`).
2. Kiểm tra badge trạng thái góc trên phải hiển thị **Đã kết nối Gemini AI**.
3. Thử lần lượt 5 khu vực:
   - **Soạn & Kiểm tra Câu hỏi AI** (tạo nháp & kiểm tra 8 tiêu chí).
   - **Kho Tri thức & Kinh Thánh AI** (tải tài liệu → duyệt → tra cứu RAG có trích dẫn).
   - **Xây dựng Đề thi AI** (đề xuất ma trận & tạo đề A/B/C/D từ câu `APPROVED`).
   - **Phân tích & Giảng dạy AI** (phân tích ngân hàng, tạo flashcard, chat Copilot).
   - **Cấu hình & Nhật ký AI** (kiểm tra hạn mức chi phí & nhật ký tiếng Việt).

## 4. Quy trình Rollback khẩn cấp
- **Tắt tức thì không cần deploy lại code:** Trên Vercel → **Environment Variables** → đổi `ENABLE_AI_CENTER` thành `false` → **Redeploy** → toàn bộ AI Center tắt an toàn trong khi Ngân hàng câu hỏi & Đề thi vẫn vận hành 100%.
- **Khôi phục dữ liệu:** Tải bản sao lưu 41 bảng định kỳ tại mục **Cài đặt → Sao lưu Toàn bộ Dữ liệu Hệ thống**.

