import NextAuth, { type NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";
import Credentials from "next-auth/providers/credentials";
import { handleGoogleSignIn } from "@/lib/services/auth-service";
import { logAudit } from "@/lib/audit/logger";
import { usersRepo } from "@/lib/db/repositories";

const isLocalDevLoginEnabled =
  process.env.NODE_ENV !== "production" &&
  process.env.ENABLE_LOCAL_DEV_LOGIN === "true";

const providers: NextAuthConfig["providers"] = [
  Google({
    clientId: process.env.GOOGLE_CLIENT_ID ?? "",
    clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    authorization: {
      params: {
        prompt: "select_account",
      },
    },
  }),
];

if (isLocalDevLoginEnabled) {
  providers.push(
    Credentials({
      id: "local-dev",
      name: "Local Dev Login",
      credentials: {
        email: { label: "Email", type: "email" },
        name: { label: "Họ và tên", type: "text" },
      },
      async authorize(credentials) {
        const email = String(credentials?.email ?? "").trim().toLowerCase();
        const name = String(credentials?.name ?? "").trim() || email.split("@")[0];
        if (!email) return null;
        return { id: email, email, name };
      },
    })
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  providers,
  session: {
    strategy: "jwt",
    maxAge: 60 * 60 * 24 * 7, // 7 days
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  callbacks: {
    async signIn({ user }) {
      if (!user.email) return "/login?error=MissingEmail";

      try {
        const result = await handleGoogleSignIn({
          email: user.email,
          fullName: user.name,
          avatarUrl: user.image,
        });

        if (!result.allowed) {
          if (result.reason === "ACCOUNT_PENDING") {
            return "/pending-approval";
          }
          return "/login?error=AccountDisabled";
        }
        return true;
      } catch (err) {
        console.error("[Auth] Google signIn failed:", err);
        return "/login?error=AuthSystemError";
      }
    },
    async jwt({ token, user }) {
      if (user?.email) {
        token.email = user.email.toLowerCase().trim();
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.email) {
        session.user.email = String(token.email);
      }
      return session;
    },
  },
  events: {
    async signOut(message) {
      const email =
        "token" in message && message.token?.email
          ? String(message.token.email)
          : "";
      if (!email) return;
      try {
        const user = await usersRepo.findByEmail(email);
        if (user) {
          await logAudit({
            userId: user.id,
            userEmail: user.email,
            action: "LOGOUT",
            entityType: "User",
            entityId: user.id,
          });
        }
      } catch {
        // Ignore audit failure during signout
      }
    },
  },
});

