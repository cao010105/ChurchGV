import { redirect } from "next/navigation";
import { signOut } from "@/auth";
import { getCurrentActor } from "@/lib/auth/session";
import { hasPermission } from "@/lib/rbac/authorization";
import { SIDEBAR_ITEMS } from "@/lib/navigation";
import { DashboardShell } from "@/components/layout/dashboard-shell";
import { settingsRepo } from "@/lib/db/repositories";
import { safeJsonParse } from "@/lib/utils";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const actor = await getCurrentActor();

  if (!actor) {
    redirect("/login");
  }
  if (actor.user.status === "PENDING") {
    redirect("/pending-approval");
  }
  if (actor.user.status === "SUSPENDED" || actor.user.status === "DISABLED") {
    redirect("/login?error=AccountDisabled");
  }

  const visibleItems = SIDEBAR_ITEMS.filter((item) =>
    hasPermission(actor, item.module, item.action)
  );

  const appNameSetting = await settingsRepo.getByKey("app_display_name");
  const appName = safeJsonParse<string>(
    appNameSetting?.value_json,
    process.env.NEXT_PUBLIC_APP_NAME ?? "CHURCH EXAM SYSTEM"
  );

  async function handleSignOut() {
    "use server";
    await signOut({ redirectTo: "/login" });
  }

  return (
    <DashboardShell
      appName={appName}
      user={{
        fullName: actor.user.full_name,
        email: actor.user.email,
        roles: actor.roles,
      }}
      items={visibleItems}
      signOutAction={handleSignOut}
    >
      {children}
    </DashboardShell>
  );
}

