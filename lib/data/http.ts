import { NextResponse } from "next/server";

import { assertRuntimeDatabase, getDb, type AppDb } from "@/db/client";
import { UnauthorizedError } from "@/lib/auth-errors";
import { ensureSystemDefaults } from "@/lib/data/system";
import { requireUser } from "@/lib/require-user";

export type AuthedHandler = (
  db: AppDb,
  userId: string,
  request: Request,
) => Promise<Response>;

/** Auth + runtime DB guard for Neon data/AI route handlers. */
export async function withAuthedDb(
  request: Request,
  handler: AuthedHandler,
): Promise<Response> {
  try {
    assertRuntimeDatabase();
    const user = await requireUser();
    const db = getDb();
    // Idempotent: empty DBs get the shared "Get Started" project/label.
    await ensureSystemDefaults(db);
    return await handler(db, user.id, request);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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

export function jsonOk<T>(data: T, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

export function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function readJsonBody<T>(request: Request): Promise<T> {
  return (await request.json()) as T;
}
