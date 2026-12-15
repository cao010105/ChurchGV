import { cache } from "react";
import { auth } from "@/auth";
import { loadActorContextByEmail } from "@/lib/rbac/authorization";
import type { ActorContext } from "@/types/domain";

/**
 * Resolves the authenticated ActorContext from the HTTP-only session cookie
 * and live database state (memoized per server request via React.cache).
 */
export const getCurrentActor = cache(async (): Promise<ActorContext | null> => {
  const session = await auth();
  const email = session?.user?.email;
  if (!email) return null;
  return loadActorContextByEmail(email);
});

