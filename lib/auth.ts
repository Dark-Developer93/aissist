import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";

import { getDb } from "@/db/client";
import * as schema from "@/db/schema";
import { queueAuthEmail } from "@/lib/email";

function appUrl(): string {
  return (
    process.env.BETTER_AUTH_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "http://localhost:3000"
  );
}

/**
 * Better Auth on Neon/Postgres via Drizzle. Email+password (verify + reset)
 * and Google OAuth with account linking by verified email.
 *
 * Google redirect URI (register in Google Cloud Console):
 *   {BETTER_AUTH_URL}/api/auth/callback/google
 * e.g. https://aissist-sadaqa.vercel.app/api/auth/callback/google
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
        variables: { name: user.name, url },
      });
    },
    async afterEmailVerification(user) {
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
  socialProviders: {
    google: {
      clientId: process.env.GOOGLE_CLIENT_ID as string,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
      prompt: "select_account",
    },
  },
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ["google"],
      allowDifferentEmails: false,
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
  trustedOrigins: [
    "http://localhost:3000",
    "https://aissist-sadaqa.vercel.app",
    "https://*.vercel.app",
  ],
  plugins: [nextCookies()],
});

export type Session = typeof auth.$Infer.Session;
