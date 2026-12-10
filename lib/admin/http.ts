import { NextResponse } from "next/server";

import { assertRuntimeDatabase, getDb, type AppDb } from "@/db/client";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth-errors";
import { AdminGuardError } from "@/lib/admin/roles";
import { requireAdmin, type AdminUser } from "@/lib/admin/require-admin";

export type AdminHandler = (
  db: AppDb,
  admin: AdminUser,
  request: Request,
) => Promise<Response>;

/** Auth + admin role + runtime DB guard for /api/admin handlers. */
export async function withAdminDb(
  request: Request,
  handler: AdminHandler,
): Promise<Response> {
  try {
    assertRuntimeDatabase();
    const admin = await requireAdmin();
    const db = getDb();
    return await handler(db, admin, request);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error instanceof ForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof AdminGuardError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: 400 },
      );
    }
    const message =
      error instanceof Error ? error.message : "Internal server error";
    if (message.includes("DATABASE_URL")) {
      return NextResponse.json({ error: message }, { status: 503 });
    }
    console.error(error);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
