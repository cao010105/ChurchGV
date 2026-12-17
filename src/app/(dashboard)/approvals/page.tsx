import { getCurrentActor } from "@/lib/auth/session";
import { getApprovalCenterData } from "@/lib/services/approval-service";
import { listClassesForActor } from "@/lib/services/class-service";
import { ApprovalCenter } from "@/components/approvals/approval-center";

export default async function ApprovalsPage({
  searchParams,
}: {
  searchParams: Promise<{ submissionId?: string }>;
}) {
  const [actor, query] = await Promise.all([getCurrentActor(), searchParams]);
  const [data, classes] = await Promise.all([
    getApprovalCenterData(actor),
    listClassesForActor(actor),
  ]);

  const canAccessPriestView = Boolean(
    actor &&
      (actor.roles.includes("PRIEST_APPROVER") ||
        actor.roles.includes("SUPER_ADMIN"))
  );

  return (
    <ApprovalCenter
      initialStats={data.stats}
      initialQueue={data.queue}
      classes={classes}
      initialSelectedId={query.submissionId}
      canAccessPriestView={canAccessPriestView}
    />
  );
}

