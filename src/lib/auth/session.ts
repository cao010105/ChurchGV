import { auth } from "@/auth";
import { loadActorContextByEmail } from "@/lib/rbac/authorization";
import type { ActorContext } from "@/types/domain";

/**
 * Resolves the authenticated ActorContext from the HTTP-only session cookie
 * and live database state (so revoked/suspended accounts are blocked immediately).
 */
export async function getCurrentActor(): Promise<ActorContext | null> {
  const session = await auth();
  const email = session?.user?.email;
  if (!email) return null;
  return loadActorContextByEmail(email);
}

