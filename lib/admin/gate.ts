import { notFound, redirect } from "next/navigation";

import { ForbiddenError, UnauthorizedError } from "@/lib/auth-errors";

/**
 * Maps auth failures for /admin layouts: signed-out → login, non-admin → 404.
 */
export function handleAdminGateError(error: unknown): never {
  if (error instanceof UnauthorizedError) {
    redirect("/auth/login?next=/admin");
  }
  if (error instanceof ForbiddenError) {
    notFound();
  }
  throw error;
}

/** Pure classifier used by tests (and docs) for the /admin gate. */
export function classifyAdminGateError(
  error: unknown,
): "unauthorized" | "forbidden" | "other" {
  if (error instanceof UnauthorizedError) return "unauthorized";
  if (error instanceof ForbiddenError) return "forbidden";
  return "other";
}
