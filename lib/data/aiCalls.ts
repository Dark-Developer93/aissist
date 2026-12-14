import { and, asc, count, eq, gte, sql } from "drizzle-orm";

import type { AppDb } from "@/db/client";
import { aiCalls, aiUsageMonthly } from "@/db/schema";
import {
  assertWithinMonthlyQuota,
  hasMonthlyCreditsRemaining,
  monthKey,
} from "@/lib/ai/quota";
import type { AiCallRecord } from "@/lib/ai/types";
import { createId } from "@/lib/ids";
import {
  AI_GENERATIONS_PER_MINUTE,
  RATE_WINDOW_MS,
  shouldRateLimit,
  retryAfterSeconds,
} from "@/convex/lib/rateLimit";

/**
 * Inserts the `ai_calls` row and increments the caller's current-month
 * `ai_usage_monthly` rollup in the same transaction, so the rollup is
 * always exactly as current as the log it's derived from (the
 * `/api/cron/ai-usage` job only backfills/reconciles past months).
 */
export async function recordAiCall(
  db: AppDb,
  record: AiCallRecord,
): Promise<void> {
  const now = new Date();
  const credits = record.credits ?? 0;
  const costMicroUsd = record.costMicroUsd ?? 0;
  const month = monthKey(now);

  await db.transaction(async (tx) => {
    await tx.insert(aiCalls).values({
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

    await tx
      .insert(aiUsageMonthly)
      .values({
        id: createId("usage"),
        userId: record.userId,
        month,
        creditsUsed: credits,
        costMicroUsd,
        callCount: 1,
      })
      .onConflictDoUpdate({
        target: [aiUsageMonthly.userId, aiUsageMonthly.month],
        set: {
          creditsUsed: sql`${aiUsageMonthly.creditsUsed} + ${credits}`,
          costMicroUsd: sql`${aiUsageMonthly.costMicroUsd} + ${costMicroUsd}`,
          callCount: sql`${aiUsageMonthly.callCount} + 1`,
          updatedAt: now,
        },
      });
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

/** Thrown by `assertNotRateLimited` when the per-minute budget is spent. */
export class RateLimitedError extends Error {
  readonly retryAfterSeconds: number;

  constructor(seconds: number) {
    super(
      `AI rate limited. Retry in ${seconds}s (limit ${AI_GENERATIONS_PER_MINUTE}/min).`,
    );
    this.name = "RateLimitedError";
    this.retryAfterSeconds = seconds;
  }
}

export async function assertNotRateLimited(
  db: AppDb,
  userId: string,
): Promise<void> {
  const limited = await checkSoftRateLimit(db, userId);
  if (limited) {
    throw new RateLimitedError(limited.retryAfterSeconds);
  }
}

/**
 * Full gate for a user-initiated AI call: the existing per-minute rate
 * limit, then the Phase 4 monthly credit quota. Throws `RateLimitedError`
 * or `QuotaExceededError` (see `lib/ai/quota.ts`) — callers map those to
 * 429 / 402 responses (see `lib/data/http.ts`).
 */
export async function assertAiCallAllowed(
  db: AppDb,
  userId: string,
  now: Date = new Date(),
): Promise<void> {
  await assertNotRateLimited(db, userId);
  await assertWithinMonthlyQuota(db, userId, now);
}

/**
 * Soft gate for best-effort AI calls (embeddings on task create/rename,
 * the backfill cron): true when neither the per-minute budget nor the
 * monthly credit quota is exhausted. Never throws — callers skip the AI
 * call and move on when this is false, same as the existing rate-limit
 * soft-skip behavior.
 */
export async function canAttemptSoftAiCall(
  db: AppDb,
  userId: string,
  now: Date = new Date(),
): Promise<boolean> {
  const limited = await checkSoftRateLimit(db, userId);
  if (limited) return false;
  return hasMonthlyCreditsRemaining(db, userId, now);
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
