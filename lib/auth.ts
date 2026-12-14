import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins";
import { eq } from "drizzle-orm";

import { getDb, hasDatabaseUrl, isBuildTime } from "@/db/client";
import * as schema from "@/db/schema";
import { isBootstrapAdminEmail } from "@/lib/admin/emails";
import { deliverAuthEmail } from "@/lib/email";
import { sendRequiredAuthEmail } from "@/lib/email/required";
import { withOnboardingCallback } from "@/lib/email/verifyUrl";
import { ensureSystemDefaults } from "@/lib/data/system";

function appUrl(): string {
  return (
    process.env.BETTER_AUTH_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "http://localhost:3000"
  );
}

/**
 * Better Auth on Neon/Postgres via Drizzle. Email + password only for now
 * (verify + reset + rate limits). Google OAuth is disabled on this stack;
 * production still uses Convex NextAuth Google at `/api/convex-auth` until
 * cutover. `GOOGLE_CLIENT_*` env vars are kept for later.
 *
 * Admin roles come from the Better Auth admin plugin (`user.role`, ban
 * fields). `ADMIN_EMAILS` (comma-separated) auto-promotes matching users
 * on sign-up and sign-in.
 *
 * Schema validation is skipped at build time (and when DATABASE_URL is not
 * yet set) so Vercel previews can compile before Abdullah provisions Neon.
 */
export const auth = betterAuth({
  appName: "AIssist",
  baseURL: appUrl(),
  secret: process.env.BETTER_AUTH_SECRET || process.env.AUTH_SECRET,
  database: drizzleAdapter(getDb(), {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
      rateLimit: schema.rateLimit,
    },
  }),
  user: {
    additionalFields: {
      plan: {
        type: ["free", "pro", "team", "business"],
        required: false,
        defaultValue: "free",
        input: false,
      },
    },
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 8,
    sendResetPassword: async ({ user, url }) => {
      await sendRequiredAuthEmail({
        to: user.email,
        templateName: "resetPassword",
        variables: { name: user.name, url },
      });
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendRequiredAuthEmail({
        to: user.email,
        templateName: "verifyEmail",
        variables: { name: user.name, url: withOnboardingCallback(url) },
      });
    },
    async afterEmailVerification(user) {
      try {
        if (hasDatabaseUrl() && !isBuildTime()) {
          await ensureSystemDefaults(getDb());
        }
      } catch (error) {
        // eslint-disable-next-line no-console -- non-fatal seed
        console.error("ensureSystemDefaults after verify failed", error);
      }
      // Welcome is nice-to-have: wait for it, but never fail verification.
      try {
        await deliverAuthEmail({
          to: user.email,
          templateName: "welcome",
          variables: {
            name: user.name,
            url: `${appUrl()}/loggedin/start`,
          },
        });
      } catch {
        // Already logged by deliverAuthEmail.
      }
    },
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 20,
    storage: "database",
  },
  session: {
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60,
    },
  },
  databaseHooks: {
    user: {
      create: {
        async before(user) {
          if (isBootstrapAdminEmail(user.email)) {
            return {
              data: {
                ...user,
                role: "admin",
              },
            };
          }
          return { data: user };
        },
      },
    },
    session: {
      create: {
        async after(session) {
          if (!hasDatabaseUrl() || isBuildTime()) return;
          try {
            const db = getDb();
            const rows = await db
              .select({
                id: schema.user.id,
                email: schema.user.email,
                role: schema.user.role,
              })
              .from(schema.user)
              .where(eq(schema.user.id, session.userId))
              .limit(1);
            const row = rows[0];
            if (
              row &&
              row.role !== "admin" &&
              isBootstrapAdminEmail(row.email)
            ) {
              await db
                .update(schema.user)
                .set({ role: "admin", updatedAt: new Date() })
                .where(eq(schema.user.id, row.id));
            }
          } catch (error) {
            console.error("ADMIN_EMAILS bootstrap on sign-in failed", error);
          }
        },
      },
    },
  },
  advanced: {
    database: {
      validateSchema: hasDatabaseUrl() && !isBuildTime(),
    },
  },
  trustedOrigins: [
    "http://localhost:3000",
    "https://aissist-sadaqa.vercel.app",
    "https://*.vercel.app",
  ],
  plugins: [
    admin({
      defaultRole: "user",
      adminRoles: ["admin"],
    }),
    nextCookies(),
  ],
});

export type Session = typeof auth.$Infer.Session;
