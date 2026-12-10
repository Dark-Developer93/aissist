import NextAuth from "next-auth";
import GoogleProvider from "next-auth/providers/google";

import { importPKCS8, SignJWT } from "jose";

import { ConvexAdapter } from "@/convex/adapters/convex";
import { isNeonDataBackend } from "@/lib/data/backend";

/**
 * Convex NextAuth stays on `/api/convex-auth` until cutover. When the data
 * backend is Neon, these Google/JWT env vars are not required for `next build`
 * and the handlers are unused (Better Auth owns `/api/auth`).
 */
function requireConvexAuthEnv(): void {
  if (isNeonDataBackend()) return;
  if (process.env.CONVEX_AUTH_PRIVATE_KEY === undefined) {
    throw new Error("Missing CONVEX_AUTH_PRIVATE_KEY");
  }
  if (process.env.JWKS === undefined) {
    throw new Error("Missing JWKS");
  }
  if (process.env.NEXT_PUBLIC_CONVEX_URL === undefined) {
    throw new Error("Missing NEXT_PUBLIC_CONVEX_URL");
  }
}

requireConvexAuthEnv();

const CONVEX_SITE_URL = (
  process.env.NEXT_PUBLIC_CONVEX_URL ?? "https://placeholder.convex.cloud"
).replace(/.cloud$/, ".site");

export const { handlers, signIn, signOut, auth } = NextAuth({
  // Better Auth owns /api/auth; keep Convex NextAuth on a side path until phase 4.
  basePath: "/api/convex-auth",
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
      authorization: {
        params: {
          prompt: "consent",
        },
      },
    }),
  ],
  adapter: ConvexAdapter,
  callbacks: {
    async session({ session }) {
      if (isNeonDataBackend() || !process.env.CONVEX_AUTH_PRIVATE_KEY) {
        return session;
      }
      const privateKey = await importPKCS8(
        process.env.CONVEX_AUTH_PRIVATE_KEY,
        "RS256",
      );

      const convexToken = await new SignJWT({
        sub: session.userId,
      })
        .setProtectedHeader({ alg: "RS256" })
        .setIssuedAt()
        .setIssuer(CONVEX_SITE_URL)
        .setAudience("convex")
        .setExpirationTime("1h")
        .sign(privateKey);

      return { ...session, convexToken };
    },
  },
});

declare module "next-auth" {
  interface Session {
    convexToken: string;
  }
}
