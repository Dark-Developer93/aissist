import { and, eq, gte, lt, sql } from "drizzle-orm";

import { requireUser } from "@/lib/require-user";
import { assertRuntimeDatabase, getDb } from "@/db/client";
import { aiCalls } from "@/db/schema";
import {
  AccessDeniedError,
  isOrgRole,
  requireAccess,
  type OrgRole,
} from "@/lib/data/access";
import { jsonError, jsonOk, readJsonBody } from "@/lib/data/http";
import { UnauthorizedError } from "@/lib/auth-errors";
import { monthKey } from "@/lib/ai/quota";
import {
  changeMemberRole,
  listOrgMembers,
  removeMember,
  setMemberAiCap,
} from "@/lib/orgs/orgs";

export const runtime = "nodejs";

type Params = { params: { orgId: string } };

async function withOrgActor(
  handler: (
    db: ReturnType<typeof getDb>,
    user: { id: string; email: string; name: string },
  ) => Promise<Response>,
): Promise<Response> {
  try {
    assertRuntimeDatabase();
    const user = await requireUser();
    return await handler(getDb(), {
      id: user.id,
      email: user.email,
      name: user.name,
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return jsonError("Unauthorized", 401);
    }
    if (error instanceof AccessDeniedError) {
      return jsonError(error.message, error.status);
    }
    console.error(error);
    return jsonError(
      error instanceof Error ? error.message : "Internal server error",
      500,
    );
  }
}

export async function GET(_request: Request, { params }: Params) {
  return withOrgActor(async (db, user) => {
    const access = await requireAccess(db, user.id, params.orgId);
    const members = await listOrgMembers(db, access);

    const month = monthKey();
    const [year, mon] = month.split("-").map(Number);
    const start = new Date(Date.UTC(year, mon - 1, 1));
    const end = new Date(Date.UTC(year, mon, 1));

    const usageRows = await db
      .select({
        userId: aiCalls.userId,
        credits: sql<number>`coalesce(sum(${aiCalls.credits}), 0)::int`,
      })
      .from(aiCalls)
      .where(
        and(
          eq(aiCalls.orgId, params.orgId),
          gte(aiCalls.createdAt, start),
          lt(aiCalls.createdAt, end),
        ),
      )
      .groupBy(aiCalls.userId);

    const usageByUser = Object.fromEntries(
      usageRows.map((row) => [row.userId, row.credits]),
    );

    return jsonOk({
      members: members.map((member) => ({
        ...member,
        creditsUsedThisMonth: usageByUser[member.userId] ?? 0,
      })),
    });
  });
}

export async function PATCH(request: Request, { params }: Params) {
  return withOrgActor(async (db, user) => {
    const body = await readJsonBody<{
      userId?: string;
      role?: string;
      aiCap?: number | null;
      remove?: boolean;
    }>(request);
    if (!body.userId) return jsonError("userId is required", 400);

    if (body.remove) {
      await removeMember(db, user, params.orgId, body.userId);
      return jsonOk({ ok: true });
    }

    if (body.role !== undefined) {
      if (!isOrgRole(body.role)) return jsonError("Invalid role", 400);
      await changeMemberRole(
        db,
        user,
        params.orgId,
        body.userId,
        body.role as OrgRole,
      );
    }

    if (body.aiCap !== undefined) {
      await setMemberAiCap(db, user, params.orgId, body.userId, body.aiCap);
    }

    return jsonOk({ ok: true });
  });
}
