import Link from "next/link";
import { Clock } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function PendingApprovalPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-700">
          <Clock className="h-6 w-6" />
        </div>
        <h1 className="text-lg font-semibold text-slate-900">
          Tài khoản đang chờ kích hoạt
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Tài khoản Google của bạn hiện ở trạng thái chờ quản trị viên Ban Giáo
          lý phê duyệt và phân công phạm vi phụ trách. Vui lòng quay lại sau khi
          nhận thông báo kích hoạt.
        </p>
        <div className="mt-6">
          <Link href="/login">
            <Button variant="outline">Quay lại trang đăng nhập</Button>
          </Link>
        </div>
      </div>
    </main>
  );
}

