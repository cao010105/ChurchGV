import { getCurrentActor } from "@/lib/auth/session";
import { assertPermission } from "@/lib/rbac/authorization";
import { auditRepo } from "@/lib/db/repositories";
import { AuditLogsTable } from "@/components/audit/audit-logs-table";
import { PageHeader } from "@/components/ui/page-header";
import { GuidePanel } from "@/components/shared/guide-panel";
import { PAGE_GUIDES } from "@/lib/constants/page-guides";

export default async function AuditLogsPage() {
  const actor = await getCurrentActor();
  assertPermission(actor, "audit", "VIEW_AUDIT");
  const logs = await auditRepo.listRecent(500);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Nhật ký Hệ thống"
        description="Lịch sử hoạt động được lưu cố định, không thể chỉnh sửa hoặc xóa."
      />
      <GuidePanel {...PAGE_GUIDES.auditLogs} />
      <AuditLogsTable logs={logs} />
    </div>
  );
}
