import { and, count, desc, eq, gte, sql } from "drizzle-orm";

import type { AppDb } from "@/db/client";
import { aiCalls, user } from "@/db/schema";
import type { AiFeature } from "@/lib/admin/features";
import {
  computeAdminAiCallStats,
  formatUsdFromMicro,
  type AdminAiCallStatus,
} from "@/lib/admin/stats";

const LIST_MAX = 200;

export type ActivityListFilters = {
  userId?: string;
  feature?: AiFeature;
  status?: AdminAiCallStatus;
  limit?: number;
  offset?: number;
};

export async function listAdminAiActivity(
  db: AppDb,
  filters: ActivityListFilters = {},
) {
  const take = Math.min(Math.max(1, Math.floor(filters.limit ?? 50)), LIST_MAX);
  const offset = Math.max(0, Math.floor(filters.offset ?? 0));

  const conditions = [];
  if (filters.userId) conditions.push(eq(aiCalls.userId, filters.userId));
  if (filters.feature) conditions.push(eq(aiCalls.feature, filters.feature));
  if (filters.status) conditions.push(eq(aiCalls.status, filters.status));
  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const rows = await db
    .select({
      id: aiCalls.id,
      userId: aiCalls.userId,
      feature: aiCalls.feature,
      operation: aiCalls.operation,
      model: aiCalls.model,
      status: aiCalls.status,
      errorCode: aiCalls.errorCode,
      attempts: aiCalls.attempts,
      fallbackUsed: aiCalls.fallbackUsed,
      latencyMs: aiCalls.latencyMs,
      inputTokens: aiCalls.inputTokens,
      outputTokens: aiCalls.outputTokens,
      costMicroUsd: aiCalls.costMicroUsd,
      createdAt: aiCalls.createdAt,
      userName: user.name,
      userEmail: user.email,
    })
    .from(aiCalls)
    .leftJoin(user, eq(aiCalls.userId, user.id))
    .where(where)
    .orderBy(desc(aiCalls.createdAt))
    .limit(take)
    .offset(offset);

  const [totalRow] = await db
    .select({ value: count() })
    .from(aiCalls)
    .where(where);

  const calls = rows.map((row) => ({
    id: row.id,
    feature: row.feature,
    operation: row.operation,
    model: row.model,
    status: row.status,
    errorCode: row.errorCode,
    attempts: row.attempts,
    fallbackUsed: row.fallbackUsed,
    latencyMs: row.latencyMs,
    inputTokens: row.inputTokens,
    outputTokens: row.outputTokens,
    costMicroUsd: row.costMicroUsd,
    costUsd: formatUsdFromMicro(row.costMicroUsd ?? 0),
    createdAt: row.createdAt.toISOString(),
    user: {
      userId: row.userId,
      email: row.userEmail ?? "(deleted user)",
      name: row.userName ?? undefined,
    },
  }));

  return {
    calls,
    total: totalRow?.value ?? 0,
    limit: take,
    offset,
  };
}

export async function listTopAiUsers(db: AppDb, days = 30, limit = 10) {
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const rows = await db
    .select({
      userId: aiCalls.userId,
      email: user.email,
      name: user.name,
      requests: count(),
      tokens: sql<number>`coalesce(sum(coalesce(${aiCalls.inputTokens}, 0) + coalesce(${aiCalls.outputTokens}, 0)), 0)::int`,
      costMicroUsd: sql<number>`coalesce(sum(coalesce(${aiCalls.costMicroUsd}, 0)), 0)::int`,
    })
    .from(aiCalls)
    .leftJoin(user, eq(aiCalls.userId, user.id))
    .where(gte(aiCalls.createdAt, since))
    .groupBy(aiCalls.userId, user.email, user.name)
    .orderBy(sql`coalesce(sum(coalesce(${aiCalls.costMicroUsd}, 0)), 0) desc`)
    .limit(limit);

  return rows.map((row) => ({
    userId: row.userId,
    email: row.email ?? "(deleted user)",
    name: row.name ?? undefined,
    requests: Number(row.requests),
    tokens: Number(row.tokens),
    costMicroUsd: Number(row.costMicroUsd),
    costUsd: formatUsdFromMicro(Number(row.costMicroUsd)),
  }));
}

export async function getAdminActivityStats(
  db: AppDb,
  options: { userId?: string; days?: number } = {},
) {
  const days = options.days ?? 30;
  const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const conditions = [gte(aiCalls.createdAt, since)];
  if (options.userId) conditions.push(eq(aiCalls.userId, options.userId));

  const rows = await db
    .select({
      userId: aiCalls.userId,
      feature: aiCalls.feature,
      status: aiCalls.status,
      latencyMs: aiCalls.latencyMs,
      fallbackUsed: aiCalls.fallbackUsed,
      attempts: aiCalls.attempts,
      inputTokens: aiCalls.inputTokens,
      outputTokens: aiCalls.outputTokens,
      costMicroUsd: aiCalls.costMicroUsd,
    })
    .from(aiCalls)
    .where(and(...conditions))
    .limit(2000);

  const features = [...new Set(rows.map((row) => row.feature))];
  return {
    windowDays: days,
    users: new Set(rows.map((row) => row.userId)).size,
    overall: computeAdminAiCallStats(rows),
    byFeature: features
      .map((feature) => ({
        feature,
        ...computeAdminAiCallStats(
          rows.filter((row) => row.feature === feature),
        ),
      }))
      .sort((a, b) => b.count - a.count),
    truncated: rows.length === 2000,
  };
}
