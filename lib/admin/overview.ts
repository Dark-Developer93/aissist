import { and, count, eq, gte, sql } from "drizzle-orm";

import type { AppDb } from "@/db/client";
import { aiCalls, session, todos, user } from "@/db/schema";
import { computeAdminAiCallStats, formatUsdFromMicro } from "@/lib/admin/stats";

function daysAgo(days: number, now = new Date()): Date {
  return new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
}

function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export type OverviewMetrics = {
  totalUsers: number;
  activeUsers7d: number;
  activeUsers30d: number;
  tasksCreated30d: number;
  tasksCompleted30d: number;
  aiRequests30d: number;
  aiTokens30d: number;
  aiCostUsd30d: string;
  aiCostMicroUsd30d: number;
  errorRate30d: number;
  signupsByDay: { date: string; count: number }[];
  aiByDay: {
    date: string;
    requests: number;
    tokens: number;
    costMicroUsd: number;
    costUsd: string;
    errors: number;
  }[];
};

export async function getOverviewMetrics(
  db: AppDb,
  now = new Date(),
): Promise<OverviewMetrics> {
  const since7 = daysAgo(7, now);
  const since30 = daysAgo(30, now);

  const [totalUsersRow] = await db.select({ value: count() }).from(user);
  const totalUsers = totalUsersRow?.value ?? 0;

  const activeUsers7dRows = await db
    .selectDistinct({ userId: session.userId })
    .from(session)
    .where(gte(session.updatedAt, since7));
  const activeUsers30dRows = await db
    .selectDistinct({ userId: session.userId })
    .from(session)
    .where(gte(session.updatedAt, since30));

  const [tasksCreatedRow] = await db
    .select({ value: count() })
    .from(todos)
    .where(gte(todos.createdAt, since30));

  const [tasksCompletedRow] = await db
    .select({ value: count() })
    .from(todos)
    .where(and(eq(todos.isCompleted, true), gte(todos.updatedAt, since30)));

  const aiRows = await db
    .select({
      createdAt: aiCalls.createdAt,
      status: aiCalls.status,
      latencyMs: aiCalls.latencyMs,
      fallbackUsed: aiCalls.fallbackUsed,
      attempts: aiCalls.attempts,
      inputTokens: aiCalls.inputTokens,
      outputTokens: aiCalls.outputTokens,
      costMicroUsd: aiCalls.costMicroUsd,
    })
    .from(aiCalls)
    .where(gte(aiCalls.createdAt, since30));

  const stats = computeAdminAiCallStats(aiRows);

  const signupRows = await db
    .select({
      day: sql<string>`to_char(${user.createdAt} at time zone 'UTC', 'YYYY-MM-DD')`,
      value: count(),
    })
    .from(user)
    .where(gte(user.createdAt, since30))
    .groupBy(sql`to_char(${user.createdAt} at time zone 'UTC', 'YYYY-MM-DD')`);

  const signupsMap = new Map(
    signupRows.map((row) => [row.day, Number(row.value)]),
  );

  const aiByDayMap = aiRows.reduce((map, row) => {
    const key = dayKey(row.createdAt);
    const current = map.get(key) ?? {
      requests: 0,
      tokens: 0,
      costMicroUsd: 0,
      errors: 0,
    };
    current.requests += 1;
    current.tokens += (row.inputTokens ?? 0) + (row.outputTokens ?? 0);
    current.costMicroUsd += row.costMicroUsd ?? 0;
    if (row.status !== "success") current.errors += 1;
    map.set(key, current);
    return map;
  }, new Map<string, { requests: number; tokens: number; costMicroUsd: number; errors: number }>());

  const dayIndexes = Array.from({ length: 30 }, (_, index) => 29 - index);
  const signupsByDay: OverviewMetrics["signupsByDay"] = dayIndexes.map(
    (daysBack) => {
      const key = dayKey(daysAgo(daysBack, now));
      return { date: key, count: signupsMap.get(key) ?? 0 };
    },
  );
  const aiByDay: OverviewMetrics["aiByDay"] = dayIndexes.map((daysBack) => {
    const key = dayKey(daysAgo(daysBack, now));
    const ai = aiByDayMap.get(key) ?? {
      requests: 0,
      tokens: 0,
      costMicroUsd: 0,
      errors: 0,
    };
    return {
      date: key,
      ...ai,
      costUsd: formatUsdFromMicro(ai.costMicroUsd),
    };
  });

  return {
    totalUsers,
    activeUsers7d: activeUsers7dRows.length,
    activeUsers30d: activeUsers30dRows.length,
    tasksCreated30d: tasksCreatedRow?.value ?? 0,
    tasksCompleted30d: tasksCompletedRow?.value ?? 0,
    aiRequests30d: stats.count,
    aiTokens30d: stats.totalTokens,
    aiCostMicroUsd30d: stats.totalCostMicroUsd,
    aiCostUsd30d: formatUsdFromMicro(stats.totalCostMicroUsd),
    errorRate30d: stats.errorRate,
    signupsByDay,
    aiByDay,
  };
}
