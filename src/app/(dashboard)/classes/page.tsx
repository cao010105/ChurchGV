import { getCurrentActor } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/authorization";
import { listClassesForActor } from "@/lib/services/class-service";
import { ClassesManager } from "@/components/classes/classes-manager";

export default async function ClassesPage() {
  const actor = await getCurrentActor();
  const classes = await listClassesForActor(actor);

  return (
    <ClassesManager
      initialClasses={classes}
      canCreate={Boolean(actor && hasPermission(actor, "classes", "CREATE"))}
      canEdit={Boolean(actor && hasPermission(actor, "classes", "EDIT"))}
    />
  );
}

