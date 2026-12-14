import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

/**
 * Optimistic auth redirects. Real session checks still happen in Server
 * Components / route handlers.
 *
 * During the Neon migration we accept either a Better Auth session cookie
 * or a legacy NextAuth/Auth.js cookie so existing Convex sessions keep
 * working until later phases cut over.
 */
const LEGACY_SESSION_COOKIES = [
  "authjs.session-token",
  "__Secure-authjs.session-token",
];

function hasLegacySessionCookie(request: NextRequest): boolean {
  return LEGACY_SESSION_COOKIES.some((name) =>
    Boolean(request.cookies.get(name)),
  );
}

function isSignedIn(request: NextRequest): boolean {
  return Boolean(getSessionCookie(request)) || hasLegacySessionCookie(request);
}

const AUTH_PATHS = new Set([
  "/auth/login",
  "/auth/signup",
  "/auth/verify",
  "/auth/forgot-password",
  "/auth/reset-password",
]);

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isLoggedInArea = pathname.startsWith("/loggedin");
  const isAdminArea = pathname.startsWith("/admin");
  const isAuthPage = AUTH_PATHS.has(pathname);
  const isInvitePage = pathname.startsWith("/invite/");

  // Invite pages are public (preview + accept-after-login).
  if (isInvitePage) {
    return NextResponse.next();
  }

  if (!isLoggedInArea && !isAdminArea && !isAuthPage) {
    return NextResponse.next();
  }

  const signedIn = isSignedIn(request);

  if ((isLoggedInArea || isAdminArea) && !signedIn) {
    const login = new URL("/auth/login", request.url);
    if (isAdminArea) login.searchParams.set("next", pathname);
    return NextResponse.redirect(login);
  }

  if (isAuthPage && signedIn && pathname !== "/auth/verify") {
    const next = request.nextUrl.searchParams.get("next");
    if (next && next.startsWith("/")) {
      return NextResponse.redirect(new URL(next, request.url));
    }
    return NextResponse.redirect(new URL("/loggedin/start", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/loggedin/:path*",
    "/invite/:path*",
    "/admin",
    "/admin/:path*",
    "/auth/login",
    "/auth/signup",
    "/auth/verify",
    "/auth/forgot-password",
    "/auth/reset-password",
  ],
};
