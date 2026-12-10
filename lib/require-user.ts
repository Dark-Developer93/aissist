import { headers } from "next/headers";

import { auth, type Session } from "@/lib/auth";
import { isBanCurrentlyActive } from "@/lib/admin/ban";
import { UnauthorizedError } from "@/lib/auth-errors";

export { UnauthorizedError };

type SessionUser = Session["user"] & {
  banned?: boolean | null;
  banExpires?: Date | string | null;
};

/**
 * Authoritative session read (skips the 5-minute cookie cache) so ban and
 * role changes take effect immediately for API guards.
 */
async function getAuthoritativeSession() {
  return auth.api.getSession({
    headers: await headers(),
    query: {
      disableCookieCache: true,
    },
  });
}

function assertNotBanned(user: SessionUser): void {
  if (
    isBanCurrentlyActive(
      user.banned,
      user.banExpires as Date | string | null | undefined,
    )
  ) {
    throw new UnauthorizedError("Your account is banned");
  }
}

/**
 * Server-side gate for route handlers and server actions. Phase 2+ data
 * access should call this (or a thin wrapper) before any ownership check.
 */
export async function requireUser(): Promise<Session["user"]> {
  const session = await getAuthoritativeSession();
  if (!session?.user) {
    throw new UnauthorizedError();
  }
  assertNotBanned(session.user as SessionUser);
  return session.user;
}

export async function getOptionalUser(): Promise<Session["user"] | null> {
  const session = await getAuthoritativeSession();
  if (!session?.user) return null;
  const user = session.user as SessionUser;
  if (isBanCurrentlyActive(user.banned, user.banExpires)) {
    return null;
  }
  return session.user;
}
