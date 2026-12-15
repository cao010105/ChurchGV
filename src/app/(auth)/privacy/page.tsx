import Link from "next/link";

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="text-2xl font-bold text-slate-900">
        Chính sách Quyền riêng tư
      </h1>
      <div className="mt-6 space-y-4 text-sm leading-relaxed text-slate-700">
        <p>
          Hệ thống CHURCH EXAM SYSTEM chỉ thu thập họ tên, địa chỉ email Google
          và ảnh đại diện công khai của người dùng nhằm mục đích xác thực tài
          khoản, phân quyền nghiệp vụ và ghi nhật ký hoạt động (Audit Log) trong
          phạm vi Ban Giáo lý.
        </p>
        <p>
          Hệ thống không lưu trữ mật khẩu Google của người dùng, không chia sẻ
          dữ liệu cá nhân cho bên thứ ba và bảo vệ toàn bộ dữ liệu ngân hàng câu
          hỏi bằng cơ chế phân quyền phía máy chủ.
        </p>
      </div>
      <div className="mt-8">
        <Link href="/login" className="text-sm font-medium text-[#1e3a5f] hover:underline">
          ← Quay lại trang đăng nhập
        </Link>
      </div>
    </main>
  );
}

