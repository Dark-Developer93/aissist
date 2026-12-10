import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";

import { getDb, hasDatabaseUrl, isBuildTime } from "@/db/client";
import * as schema from "@/db/schema";
import { queueAuthEmail } from "@/lib/email";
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
      queueAuthEmail({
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
      queueAuthEmail({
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
      queueAuthEmail({
        to: user.email,
        templateName: "welcome",
        variables: {
          name: user.name,
          url: `${appUrl()}/loggedin/start`,
        },
      });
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
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
