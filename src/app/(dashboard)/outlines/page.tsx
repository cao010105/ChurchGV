import { getCurrentActor } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/authorization";
import { listClassesForActor } from "@/lib/services/class-service";
import { getCurriculumData } from "@/lib/services/curriculum-service";
import { listStudyOutlines } from "@/lib/services/outline-service";
import { listSubjectsForActor } from "@/lib/services/subject-service";
import { OutlinesManager } from "@/components/outlines/outlines-manager";

export default async function OutlinesPage() {
  const actor = await getCurrentActor();
  const [outlines, curriculum, classes, subjects] = await Promise.all([
    listStudyOutlines(actor),
    getCurriculumData(actor),
    listClassesForActor(actor),
    listSubjectsForActor(actor),
  ]);

  return (
    <OutlinesManager
      initialOutlines={outlines}
      classes={classes}
      subjects={subjects}
      lessons={curriculum.lessons}
      canCreate={Boolean(actor && hasPermission(actor, "blueprints", "CREATE"))}
      canDelete={Boolean(actor && hasPermission(actor, "blueprints", "DELETE"))}
    />
  );
}
