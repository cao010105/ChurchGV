import { redirect } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/session";
import { assertActiveActor } from "@/lib/rbac/authorization";
import { ProfileForm } from "@/components/profile/profile-form";

export default async function ProfilePage() {
  const rawActor = await getCurrentActor();
  if (!rawActor) redirect("/login");
  const actor = assertActiveActor(rawActor);
  return <ProfileForm user={actor.user} roles={actor.roles} />;
}

