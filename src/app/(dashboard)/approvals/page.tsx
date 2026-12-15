import { getCurrentActor } from "@/lib/auth/session";
import { getApprovalCenterData } from "@/lib/services/approval-service";
import { listClassesForActor } from "@/lib/services/class-service";
import { ApprovalCenter } from "@/components/approvals/approval-center";

export default async function ApprovalsPage() {
  const actor = await getCurrentActor();
  const [data, classes] = await Promise.all([
    getApprovalCenterData(actor),
    listClassesForActor(actor),
  ]);

  return (
    <ApprovalCenter
      initialStats={data.stats}
      initialQueue={data.queue}
      classes={classes}
    />
  );
}

