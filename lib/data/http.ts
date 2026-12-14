import { NextResponse } from "next/server";

import { assertRuntimeDatabase, getDb, type AppDb } from "@/db/client";
import { RateLimitedError } from "@/lib/data/aiCalls";
import { DailyFreeLimitError, FreeTierBusyError } from "@/lib/ai/freeTier";
import { QuotaExceededError } from "@/lib/ai/quota";
import { UnauthorizedError } from "@/lib/auth-errors";
import {
  AccessDeniedError,
  requireAccess,
  type AccessContext,
} from "@/lib/data/access";
import { ensureSystemDefaults } from "@/lib/data/system";
import { requireUser } from "@/lib/require-user";

export type AuthedHandler = (
  db: AppDb,
  userId: string,
  request: Request,
) => Promise<Response>;

export type AuthedWorkspaceHandler = (
  db: AppDb,
  access: AccessContext,
  request: Request,
) => Promise<Response>;

/** Workspace org id from header or query (personal when absent). */
export function parseWorkspaceOrgId(request: Request): string | null {
  const header = request.headers.get("x-workspace-org-id")?.trim();
  if (header) return header;
  try {
    const q = new URL(request.url).searchParams.get("orgId")?.trim();
    return q || null;
  } catch {
    return null;
  }
}

/**
 * JSON body shape shared with the Convex AI HTTP actions' `AiErrorBody`
 * (`convex/lib/assistant/protocol.ts`), so `lib/ai/client.ts` (used by
 * both backends for chat/capture) parses either one the same way. Other
 * Neon routes read this via `lib/query/api-client.ts`'s flat-or-nested
 * `request()` helper.
 */
export function aiErrorResponse(
  code: string,
  message: string,
  status: number,
  extra: Record<string, unknown> = {},
  headers: Record<string, string> = {},
) {
  return NextResponse.json(
    { error: { code, message, ...extra } },
    { status, headers },
  );
}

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
    if (error instanceof AccessDeniedError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status },
      );
    }
    if (error instanceof QuotaExceededError) {
      return aiErrorResponse("quota_exceeded", error.message, 402, {
        resetsAt: error.resetsAt.toISOString(),
        creditsUsed: error.creditsUsed,
        creditsLimit: error.creditsLimit,
      });
    }
    if (error instanceof DailyFreeLimitError) {
      return aiErrorResponse("daily_limit", error.message, 429, {
        resetsAt: error.resetsAt.toISOString(),
      });
    }
    if (error instanceof FreeTierBusyError) {
      return aiErrorResponse(
        "rate_limited",
        error.message,
        429,
        { retryAfterSeconds: error.retryAfterSeconds },
        { "Retry-After": String(error.retryAfterSeconds) },
      );
    }
    if (error instanceof RateLimitedError) {
      return aiErrorResponse(
        "rate_limited",
        error.message,
        429,
        { retryAfterSeconds: error.retryAfterSeconds },
        { "Retry-After": String(error.retryAfterSeconds) },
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

/**
 * Auth + workspace scope via `X-Workspace-Org-Id` / `?orgId=` + `requireAccess`.
 * Personal workspace when org id is absent.
 */
export async function withAuthedWorkspace(
  request: Request,
  handler: AuthedWorkspaceHandler,
): Promise<Response> {
  return withAuthedDb(request, async (db, userId, req) => {
    const orgId = parseWorkspaceOrgId(req);
    const access = await requireAccess(db, userId, orgId);
    return handler(db, access, req);
  });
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
