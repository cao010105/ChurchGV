# TECHNICAL DEBT REPORT – CHURCH EXAM SYSTEM

| ID | Mức độ | Hạng mục | Trạng thái | Hướng xử lý đề xuất |
|---|---|---|---|---|
| TD-01 | **HIGH** | N+1 queries khi tải danh sách Đề thi và Ma trận | **Đã giải quyết** | Đã thay bằng `batchGet` + pure evaluator. |
| TD-02 | **HIGH** | Monolithic Export Service (721 dòng) & Exam Generator (537 dòng) | **Đã giải quyết** | Đã tách theo Strategy + Factory Pattern. |
| TD-03 | **MEDIUM** | Thiếu transaction đa bảng trên Google Sheets (multi-sheet atomicity) | **Rủi ro nền tảng (đã giảm thiểu)** | Đã thêm `KeyedAsyncMutex` + retry backoff; khi quy mô > 5.000 câu hỏi hoặc nhiều người ghi đồng thời, chuyển sang `DB_PROVIDER=postgres` (PostgreSQL/Supabase). |
| TD-04 | **MEDIUM** | Font tiếng Việt có dấu cho `@react-pdf/renderer` (hiện dùng Helvetica fallback để không phụ thuộc mạng) | **Cần nâng cấp ở GĐ6** | Nhúng file font `.ttf` tiếng Việt (`NotoSerif-Regular.ttf`, `NotoSerif-Bold.ttf`) vào `public/fonts/` và đăng ký qua `Font.register()`. |
| TD-05 | **LOW** | UI Form Components lớn (`question-form-modal.tsx`, `curriculum-manager.tsx`) | **Lên lịch** | Tách thành các sub-component theo từng tab/loại câu hỏi khi mở rộng UI. |
| TD-06 | **LOW** | Chưa triển khai Giai đoạn 6 (AI hỗ trợ, Báo cáo Excel, Backup 29 bảng) | **Trong lộ trình** | Triển khai ở Giai đoạn 6 theo kiến trúc Adapter Pattern đã chuẩn bị. |

