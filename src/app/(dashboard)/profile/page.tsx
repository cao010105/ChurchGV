import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { assertActiveActor } from "@/lib/rbac/authorization";
import { ProfileForm } from "@/components/profile/profile-form";
import { GuidePanel } from "@/components/shared/guide-panel";
import { PAGE_GUIDES } from "@/lib/constants/page-guides";

export default async function ProfilePage() {
  const rawActor = await getCurrentActor();
  if (!rawActor) redirect("/login");
  const actor = assertActiveActor(rawActor);
  return (
    <div className="space-y-6">
      <GuidePanel {...PAGE_GUIDES.profile} />
      <ProfileForm user={actor.user} roles={actor.roles} />
    </div>
  );
}

