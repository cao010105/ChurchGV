import { getCurrentActor } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/authorization";
import { listBlueprintsWithDetails } from "@/lib/services/blueprint-service";
import { listClassesForActor } from "@/lib/services/class-service";
import { getCurriculumData } from "@/lib/services/curriculum-service";
import { listSubjectsForActor } from "@/lib/services/subject-service";
import { BlueprintsManager } from "@/components/blueprints/blueprints-manager";

export default async function BlueprintsPage() {
  const actor = await getCurrentActor();
  const [blueprints, classes, subjects, curriculum] = await Promise.all([
    listBlueprintsWithDetails(actor),
    listClassesForActor(actor),
    listSubjectsForActor(actor),
    getCurriculumData(actor),
  ]);

  return (
    <BlueprintsManager
      initialBlueprints={blueprints}
      classes={classes}
      subjects={subjects}
      lessons={curriculum.lessons}
      topics={curriculum.topics}
      canCreate={Boolean(actor && hasPermission(actor, "blueprints", "CREATE"))}
      canEdit={Boolean(actor && hasPermission(actor, "blueprints", "EDIT"))}
      canDelete={Boolean(actor && hasPermission(actor, "blueprints", "DELETE"))}
    />
  );
}

