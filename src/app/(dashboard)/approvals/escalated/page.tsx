import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { listClassesForActor } from "@/lib/services/class-service";
import { curriculumRepo } from "@/lib/db/curriculum-repositories";
import { listEscalatedApprovalsForPriest } from "@/modules/notifications/application/escalation-service";
import { PriestEscalationsView } from "@/components/approvals/priest-escalations-view";

export default async function PriestEscalatedApprovalsPage({
  searchParams,
}: {
  searchParams: Promise<{ submissionId?: string }>;
}) {
  const [actor, query] = await Promise.all([getCurrentActor(), searchParams]);
  if (!actor) redirect("/login");

  const isPriestOrAdmin =
    actor.roles.includes("PRIEST_APPROVER") ||
    actor.roles.includes("SUPER_ADMIN");

  if (!isPriestOrAdmin) {
    return (
      <div className="mx-auto max-w-xl rounded-xl border border-rose-200 bg-rose-50 p-6 text-center text-sm text-rose-900">
        <h1 className="text-lg font-bold">Không có quyền truy cập</h1>
        <p className="mt-2">
          Trang Phê duyệt Cấp cao chỉ dành cho <strong>Cha phê duyệt</strong>{" "}
          (hoặc Quản trị tối cao).
        </p>
      </div>
    );
  }

  const [items, classes, topics] = await Promise.all([
    listEscalatedApprovalsForPriest(actor, { status: "ALL" }),
    listClassesForActor(actor),
    curriculumRepo.listTopics(),
  ]);

  return (
    <PriestEscalationsView
      initialItems={items}
      classes={classes}
      topics={topics}
      initialSelectedId={query.submissionId}
    />
  );
}

