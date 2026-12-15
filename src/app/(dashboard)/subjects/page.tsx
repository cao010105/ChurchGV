import { getCurrentActor } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/authorization";
import { listClassesForActor } from "@/lib/services/class-service";
import { listSubjectsForActor } from "@/lib/services/subject-service";
import { SubjectsManager } from "@/components/subjects/subjects-manager";

export default async function SubjectsPage() {
  const actor = await getCurrentActor();
  const [subjects, classes] = await Promise.all([
    listSubjectsForActor(actor),
    listClassesForActor(actor),
  ]);

  return (
    <SubjectsManager
      initialSubjects={subjects}
      classes={classes}
      canCreate={Boolean(actor && hasPermission(actor, "subjects", "CREATE"))}
      canEdit={Boolean(actor && hasPermission(actor, "subjects", "EDIT"))}
    />
  );
}

