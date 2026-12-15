import { getCurrentActor } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/authorization";
import { ReportService } from "@/modules/reports/application/report-service";
import { ReportsDashboard } from "@/components/reports/reports-dashboard";

export default async function ReportsPage() {
  const actor = await getCurrentActor();
  const reportService = new ReportService();
  const report = await reportService.generateBundle(actor);

  return (
    <ReportsDashboard
      report={report}
      canExport={Boolean(actor && hasPermission(actor, "reports", "EXPORT"))}
    />
  );
}

