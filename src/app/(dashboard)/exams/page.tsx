import { getCurrentActor } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/authorization";
import { listExamsForActor } from "@/lib/services/exam-generator-service";
import { ExamListView } from "@/components/exams/exam-list-view";

export default async function ExamsPage() {
  const actor = await getCurrentActor();
  const exams = await listExamsForActor(actor);

  return (
    <ExamListView
      initialExams={exams}
      canCreate={Boolean(actor && hasPermission(actor, "exams", "CREATE"))}
      canDelete={Boolean(actor && hasPermission(actor, "exams", "DELETE"))}
      isSuperAdmin={Boolean(actor && actor.roles.includes("SUPER_ADMIN"))}
    />
  );
}
