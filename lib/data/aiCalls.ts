import { and, asc, count, eq, gte, sql } from "drizzle-orm";

import type { AppDb } from "@/db/client";
import { aiCalls } from "@/db/schema";
import type { AiCallRecord } from "@/lib/ai/types";
import { createId } from "@/lib/ids";
import {
  AI_GENERATIONS_PER_MINUTE,
  RATE_WINDOW_MS,
  shouldRateLimit,
  retryAfterSeconds,
} from "@/convex/lib/rateLimit";

export async function recordAiCall(
  db: AppDb,
  record: AiCallRecord,
): Promise<void> {
  await db.insert(aiCalls).values({
    id: createId("aicall"),
    userId: record.userId,
    feature: record.feature,
    operation: record.operation,
    model: record.model,
    status: record.status,
    errorCode: record.errorCode,
    attempts: record.attempts,
    fallbackUsed: record.fallbackUsed,
    latencyMs: record.latencyMs,
    inputTokens: record.inputTokens,
    outputTokens: record.outputTokens,
    costMicroUsd: record.costMicroUsd,
    credits: record.credits,
  });
}

export async function countRecentAiCalls(
  db: AppDb,
  userId: string,
  now = Date.now(),
): Promise<{ count: number; oldest: number | null }> {
  const since = new Date(now - RATE_WINDOW_MS);
  const rows = await db
    .select({
      createdAt: aiCalls.createdAt,
    })
    .from(aiCalls)
    .where(and(eq(aiCalls.userId, userId), gte(aiCalls.createdAt, since)))
    .orderBy(asc(aiCalls.createdAt));

  return {
    count: rows.length,
    oldest: rows[0]?.createdAt.getTime() ?? null,
  };
}

/** Soft check — returns retry info when over budget, else null. */
export async function checkSoftRateLimit(
  db: AppDb,
  userId: string,
): Promise<{ retryAfterSeconds: number } | null> {
  const { count: n, oldest } = await countRecentAiCalls(db, userId);
  if (!shouldRateLimit(n, oldest) || oldest === null) {
    return null;
  }
  return { retryAfterSeconds: retryAfterSeconds(oldest, Date.now()) };
}

export async function assertNotRateLimited(
  db: AppDb,
  userId: string,
): Promise<void> {
  const limited = await checkSoftRateLimit(db, userId);
  if (limited) {
    const error = new Error(
      `AI rate limited. Retry in ${limited.retryAfterSeconds}s (limit ${AI_GENERATIONS_PER_MINUTE}/min).`,
    );
    (error as Error & { retryAfterSeconds?: number }).retryAfterSeconds =
      limited.retryAfterSeconds;
    throw error;
  }
}

export async function listAiCallsForUser(
  db: AppDb,
  userId: string,
  limit = 50,
) {
  return db
    .select()
    .from(aiCalls)
    .where(eq(aiCalls.userId, userId))
    .orderBy(sql`${aiCalls.createdAt} desc`)
    .limit(limit);
}

export async function countAiCallsForUser(db: AppDb, userId: string) {
  const rows = await db
    .select({ value: count() })
    .from(aiCalls)
    .where(eq(aiCalls.userId, userId));
  return rows[0]?.value ?? 0;
}
