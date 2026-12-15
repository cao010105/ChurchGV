import { getCurrentActor } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/authorization";
import { listUsersWithAccess } from "@/lib/services/user-service";
import { UsersManager } from "@/components/admin/users-manager";

export default async function AdminUsersPage() {
  const actor = await getCurrentActor();
  const users = await listUsersWithAccess(actor);

  return (
    <UsersManager
      initialUsers={users}
      canCreate={Boolean(actor && hasPermission(actor, "users", "CREATE"))}
      canEdit={Boolean(actor && hasPermission(actor, "users", "EDIT"))}
      isSuperAdmin={Boolean(actor?.roles.includes("SUPER_ADMIN"))}
    />
  );
}

