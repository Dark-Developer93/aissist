import { headers } from "next/headers";

import { auth, type Session } from "@/lib/auth";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth-errors";
import { isAdminRole } from "@/lib/admin/roles";

export type AdminUser = Session["user"] & {
  role?: string | null;
  banned?: boolean | null;
};

/**
 * Server-side gate for /admin pages and /api/admin handlers.
 * Non-admins throw ForbiddenError (callers map to 403 / notFound).
 */
export async function requireAdmin(): Promise<AdminUser> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session?.user) {
    throw new UnauthorizedError();
  }
  const user = session.user as AdminUser;
  if (user.banned) {
    throw new ForbiddenError("Your account is banned");
  }
  if (!isAdminRole(user.role)) {
    throw new ForbiddenError("Admin only");
  }
  return user;
}

export async function getOptionalAdmin(): Promise<AdminUser | null> {
  try {
    return await requireAdmin();
  } catch {
    return null;
  }
}
