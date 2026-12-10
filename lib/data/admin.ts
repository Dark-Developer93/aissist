import { and, desc, eq, gte, inArray } from "drizzle-orm";

import type { AppDb } from "@/db/client";
import { aiCalls, user } from "@/db/schema";
import { isAdminEmail } from "@/convex/lib/admin";
import { computeAiCallStats } from "@/convex/lib/aiStats";
import type { AiFeature } from "@/convex/lib/aiCallSchema";
import { isAdminRole } from "@/lib/admin/roles";
import { getOptionalUser } from "@/lib/require-user";

const LIST_MAX = 200;
const USERS_MAX = 100;
const STATS_WINDOW_DAYS = 30;
const STATS_MAX_ROWS = 5000;

function userLooksAdmin(current: {
  email: string;
  role?: string | null;
}): boolean {
  return isAdminRole(current.role) || isAdminEmail(current.email);
}

export async function viewerIsAdmin(): Promise<boolean> {
  const current = await getOptionalUser();
  if (!current) return false;
  return userLooksAdmin(
    current as { email: string; role?: string | null },
  );
}

export async function requireAdmin(): Promise<{ id: string; email: string }> {
  const current = await getOptionalUser();
  if (
    !current ||
    !userLooksAdmin(current as { email: string; role?: string | null })
  ) {
    throw new Error("Admin only");
  }
  return { id: current.id, email: current.email };
}

type ActivityUser = {
  userId: string;
  email: string;
  name?: string;
};

export async function listAiCallsForAdmin(
  db: AppDb,
  options: { limit?: number; userId?: string } = {},
) {
  const take = Math.min(Math.max(1, Math.floor(options.limit ?? 50)), LIST_MAX);
  const rows = options.userId
    ? await db
        .select()
        .from(aiCalls)
        .where(eq(aiCalls.userId, options.userId))
        .orderBy(desc(aiCalls.createdAt))
        .limit(take)
    : await db
        .select()
        .from(aiCalls)
        .orderBy(desc(aiCalls.createdAt))
        .limit(take);

  const userIds = [...new Set(rows.map((row) => row.userId))];
  const userRows =
    userIds.length === 0
      ? []
      : await db.select().from(user).where(inArray(user.id, userIds));
  const usersById = new Map<string, ActivityUser>(
    userRows.map((row) => [
      row.id,
      {
        userId: row.id,
        email: row.email,
        name: row.name,
      },
    ]),
  );
  userIds.forEach((id) => {
    if (!usersById.has(id)) {
      usersById.set(id, {
        userId: id,
        email: "(deleted user)",
      });
    }
  });

  const calls = rows.map((row) => ({
    _id: row.id,
    _creationTime: row.createdAt.getTime(),
    feature: row.feature as AiFeature,
    operation: row.operation as "generate" | "embed",
    model: row.model,
    status: row.status,
    errorCode: row.errorCode ?? undefined,
    attempts: row.attempts,
    fallbackUsed: row.fallbackUsed,
    latencyMs: row.latencyMs,
    inputTokens: row.inputTokens ?? undefined,
    outputTokens: row.outputTokens ?? undefined,
    user: usersById.get(row.userId) ?? {
      userId: row.userId,
      email: "(deleted user)",
    },
  }));

  const filterUsers = new Map<string, ActivityUser>();
  calls.forEach((call) => filterUsers.set(call.user.userId, call.user));
  if (options.userId) {
    const selected = usersById.get(options.userId);
    if (selected) filterUsers.set(options.userId, selected);
  }

  return {
    calls,
    users: [...filterUsers.values()]
      .sort((a, b) => a.email.localeCompare(b.email))
      .slice(0, USERS_MAX),
  };
}

export async function statsAiCallsForAdmin(
  db: AppDb,
  options: { userId?: string } = {},
) {
  const since = new Date(Date.now() - STATS_WINDOW_DAYS * 24 * 60 * 60 * 1000);
  const rows = options.userId
    ? await db
        .select()
        .from(aiCalls)
        .where(
          and(
            eq(aiCalls.userId, options.userId),
            gte(aiCalls.createdAt, since),
          ),
        )
        .orderBy(desc(aiCalls.createdAt))
        .limit(STATS_MAX_ROWS)
    : await db
        .select()
        .from(aiCalls)
        .where(gte(aiCalls.createdAt, since))
        .orderBy(desc(aiCalls.createdAt))
        .limit(STATS_MAX_ROWS);

  const features = [...new Set(rows.map((row) => row.feature))] as AiFeature[];
  const toStatsInput = (
    list: typeof rows,
  ): {
    latencyMs: number;
    status: (typeof rows)[number]["status"];
    fallbackUsed: boolean;
    attempts: number;
    inputTokens?: number;
    outputTokens?: number;
  }[] =>
    list.map((row) => ({
      latencyMs: row.latencyMs,
      status: row.status,
      fallbackUsed: row.fallbackUsed,
      attempts: row.attempts,
      inputTokens: row.inputTokens ?? undefined,
      outputTokens: row.outputTokens ?? undefined,
    }));

  return {
    windowDays: STATS_WINDOW_DAYS,
    users: new Set(rows.map((row) => row.userId)).size,
    overall: computeAiCallStats(toStatsInput(rows)),
    byFeature: features.map((feature) => ({
      feature,
      ...computeAiCallStats(
        toStatsInput(rows.filter((row) => row.feature === feature)),
      ),
    })),
    truncated: rows.length >= STATS_MAX_ROWS,
  };
}
