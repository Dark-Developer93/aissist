import { headers } from "next/headers";

import { auth, type Session } from "@/lib/auth";
import { UnauthorizedError } from "@/lib/auth-errors";

export { UnauthorizedError };

/**
 * Server-side gate for route handlers and server actions. Phase 2+ data
 * access should call this (or a thin wrapper) before any ownership check.
 */
export async function requireUser(): Promise<Session["user"]> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session?.user) {
    throw new UnauthorizedError();
  }
  return session.user;
}

export async function getOptionalUser(): Promise<Session["user"] | null> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  return session?.user ?? null;
}
