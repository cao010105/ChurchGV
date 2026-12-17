import { getCurrentActor } from "@/lib/auth/session";
import { bulkDeleteService } from "@/modules/admin/application/bulk-delete-service";
import { BulkDeleteManager } from "@/components/admin/bulk-delete-manager";
import { ShieldAlert } from "lucide-react";

export default async function SuperAdminDataManagementPage() {
  const actor = await getCurrentActor();

  if (!actor || !actor.roles.includes("SUPER_ADMIN")) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-rose-600" />
        <h1 className="mt-3 text-lg font-bold text-rose-900">
          Truy cập bị từ chối (Chỉ dành cho Super Admin)
        </h1>
        <p className="mt-1 text-sm text-rose-700">
          Chức năng Quản lý &amp; Xóa dữ liệu hàng loạt chỉ dành riêng cho tài
          khoản Quyền tối cao (Super Admin).
        </p>
      </div>
    );
  }

  const initialData = await bulkDeleteService.loadWorkspace(actor);

  return (
    <BulkDeleteManager
      initialData={initialData}
      superAdminEmail={actor.user.email}
    />
  );
}

