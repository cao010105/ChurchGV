import Link from "next/link";

export default function TermsPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="text-2xl font-bold text-slate-900">Điều khoản Sử dụng</h1>
      <div className="mt-6 space-y-4 text-sm leading-relaxed text-slate-700">
        <p>
          Người dùng cam kết đóng góp câu hỏi chính xác, tôn trọng quy trình phê
          duyệt QL-01 và chỉ sử dụng câu hỏi đã được phê duyệt cho các kỳ thi
          chính thức của nhà thờ.
        </p>
        <p>
          Mọi thao tác quản trị, gửi duyệt, phê duyệt và xuất đề thi đều được
          ghi nhận trong Nhật ký hệ thống để đảm bảo tính minh bạch và trách
          nhiệm giải trình.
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

