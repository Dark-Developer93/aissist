import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * This file intentionally does NOT `export { auth as middleware } from "@/auth"`
 * (as it used to) or import anything from "@/auth" at all.
 *
 * "@/auth" configures NextAuth with the Convex adapter
 * (`convex/adapters/convex`), and that adapter module throws at *import
 * time* if `CONVEX_AUTH_ADAPTER_SECRET` isn't readable in the current
 * runtime (see `convex/adapters/convex/index.ts` and
 * `convex/adapters/convex/utils.ts`). Next.js Middleware runs in the Edge
 * Runtime, and on Vercel, environment variables can be scoped/visible
 * differently there than in regular serverless functions or Server
 * Components (e.g. "Sensitive" env vars are deliberately excluded from the
 * Edge runtime). That mismatch is what turned "missing env var" into a
 * `MIDDLEWARE_INVOCATION_FAILED` 500 on every route, even though the
 * variable is set for all environments.
 *
 * Sign-in/sign-out and session validation (`auth()`, the ConvexAdapter,
 * `CONVEX_AUTH_PRIVATE_KEY` signing, etc.) still run exactly as before -
 * they execute in Server Components, Route Handlers and Server Actions,
 * which use the Node.js runtime and do have access to all configured
 * environment variables. Only the previously-crashing Edge middleware is
 * replaced here.
 *
 * In place of the old (no-op) middleware, this does an "optimistic"
 * redirect based on the presence of the NextAuth/Auth.js session cookie,
 * without decoding or validating it (that still can't safely happen at the
 * edge without the adapter). This is the pattern Auth.js recommends when a
 * database adapter isn't Edge-compatible: https://authjs.dev/guides/edge-compatibility.
 * The real session check still happens server-side via `auth()` in
 * `app/(authenticated)/loggedin/layout.tsx`.
 */
const SESSION_COOKIE_NAMES = [
  "authjs.session-token",
  "__Secure-authjs.session-token",
];

function hasSessionCookie(request: NextRequest): boolean {
  return SESSION_COOKIE_NAMES.some((name) =>
    Boolean(request.cookies.get(name))
  );
}

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isLoggedInArea = pathname.startsWith("/loggedin");
  const isAuthPage = pathname === "/auth/login" || pathname === "/auth/signup";

  if (!isLoggedInArea && !isAuthPage) {
    return NextResponse.next();
  }

  const signedIn = hasSessionCookie(request);

  if (isLoggedInArea && !signedIn) {
    return NextResponse.redirect(new URL("/auth/login", request.url));
  }

  if (isAuthPage && signedIn) {
    return NextResponse.redirect(new URL("/loggedin/start", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/loggedin/:path*", "/auth/login", "/auth/signup"],
};
