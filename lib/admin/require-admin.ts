import { eq } from "drizzle-orm";
import { headers } from "next/headers";

import { assertRuntimeDatabase, getDb } from "@/db/client";
import { user as userTable } from "@/db/schema";
import { auth, type Session } from "@/lib/auth";
import { isBanCurrentlyActive } from "@/lib/admin/ban";
import { isAdminRole } from "@/lib/admin/roles";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth-errors";

export type AdminUser = Session["user"] & {
  role?: string | null;
  banned?: boolean | null;
  banExpires?: Date | string | null;
};

/**
 * Server-side gate for /admin pages and /api/admin handlers.
 * Non-admins throw ForbiddenError (callers map to 403 / notFound).
 *
 * Role and ban status are read fresh from the database so a demotion or ban
 * is enforced immediately even while the Better Auth cookie cache is warm.
 */
export async function requireAdmin(): Promise<AdminUser> {
  const session = await auth.api.getSession({
    headers: await headers(),
    query: {
      disableCookieCache: true,
    },
  });
  if (!session?.user) {
    throw new UnauthorizedError();
  }

  assertRuntimeDatabase();
  const db = getDb();
  const [row] = await db
    .select({
      id: userTable.id,
      email: userTable.email,
      name: userTable.name,
      role: userTable.role,
      banned: userTable.banned,
      banExpires: userTable.banExpires,
      image: userTable.image,
      emailVerified: userTable.emailVerified,
      createdAt: userTable.createdAt,
      updatedAt: userTable.updatedAt,
    })
    .from(userTable)
    .where(eq(userTable.id, session.user.id))
    .limit(1);

  if (!row) {
    throw new UnauthorizedError();
  }

  if (isBanCurrentlyActive(row.banned, row.banExpires)) {
    throw new ForbiddenError("Your account is banned");
  }
  if (!isAdminRole(row.role)) {
    throw new ForbiddenError("Admin only");
  }

  return {
    ...session.user,
    ...row,
    role: row.role,
    banned: row.banned,
    banExpires: row.banExpires,
  } as AdminUser;
}

export async function getOptionalAdmin(): Promise<AdminUser | null> {
  try {
    return await requireAdmin();
  } catch {
    return null;
  }
}
