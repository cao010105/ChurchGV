import { getCurrentActor } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/authorization";
import { listClassesForActor } from "@/lib/services/class-service";
import { getCurriculumData } from "@/lib/services/curriculum-service";
import { listSubjectsForActor } from "@/lib/services/subject-service";
import { CurriculumManager } from "@/components/curriculum/curriculum-manager";

export default async function CurriculumPage() {
  const actor = await getCurrentActor();
  const [data, classes, subjects] = await Promise.all([
    getCurriculumData(actor),
    listClassesForActor(actor),
    listSubjectsForActor(actor),
  ]);

  return (
    <CurriculumManager
      initialSchoolYears={data.schoolYears}
      initialTerms={data.terms}
      initialLessons={data.lessons}
      initialTopics={data.topics}
      classes={classes}
      subjects={subjects}
      canCreate={Boolean(actor && hasPermission(actor, "curriculum", "CREATE"))}
      canEdit={Boolean(actor && hasPermission(actor, "curriculum", "EDIT"))}
      canDelete={Boolean(actor && hasPermission(actor, "curriculum", "DELETE"))}
    />
  );
}

