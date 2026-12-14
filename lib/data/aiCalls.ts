import { and, asc, count, eq, gte, sql } from "drizzle-orm";

import type { AppDb } from "@/db/client";
import { aiCalls, aiUsageMonthly } from "@/db/schema";
import {
  assertWithinMonthlyQuota,
  hasMonthlyCreditsRemaining,
  isPersonalAiCall,
  monthKey,
} from "@/lib/ai/quota";
import type { AiCallRecord } from "@/lib/ai/types";
import {
  assertFreeTierAllowed,
  canAttemptFreeTier,
  resolveGenerationModel,
} from "@/lib/data/freeTierGuard";
import { createId } from "@/lib/ids";
import {
  AI_GENERATIONS_PER_MINUTE,
  RATE_WINDOW_MS,
  shouldRateLimit,
  retryAfterSeconds,
} from "@/convex/lib/rateLimit";

export type AiCallGateOptions = {
  now?: Date;
  /**
   * Gemini model the upcoming call will hit. Defaults to the caller's
   * generation model (flash-lite for Free users when free-tier is on).
   */
  model?: string;
  /**
   * When set, monthly credits come from the org pool (plan × seats) instead
   * of the caller's personal plan. Free-tier / flash-lite guards still run.
   */
  orgId?: string | null;
};

/**
 * Inserts the `ai_calls` row. Personal calls also increment the caller's
 * current-month `ai_usage_monthly` rollup in the same transaction. Org-
 * workspace calls only write `ai_calls` (with `orgId`) — the org pool is
 * aggregated from that log.
 */
export async function recordAiCall(
  db: AppDb,
  record: AiCallRecord,
): Promise<void> {
  const now = new Date();
  const credits = record.credits ?? 0;
  const costMicroUsd = record.costMicroUsd ?? 0;
  const month = monthKey(now);
  const orgId = record.orgId ?? null;

  await db.transaction(async (tx) => {
    await tx.insert(aiCalls).values({
      id: createId("aicall"),
      userId: record.userId,
      orgId,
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
      turnId: record.turnId ?? null,
    });

    if (!isPersonalAiCall(orgId)) {
      return;
    }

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
 * Full gate for a user-initiated AI call on the Neon path:
 * 1. per-user per-minute rate limit
 * 2. Free Google tier guards (global RPM/RPD + Free-user daily share)
 * 3. monthly credit quota (personal plan, or org pool when `orgId` is set)
 *
 * Convex preview does not call this (rate-limit only there — free-tier
 * guards are a Neon no-op counterpart, not ported).
 *
 * Throws `RateLimitedError`, `FreeTierBusyError`, `DailyFreeLimitError`,
 * or `QuotaExceededError` — see `lib/data/http.ts` for status mapping.
 */
export async function assertAiCallAllowed(
  db: AppDb,
  userId: string,
  options: AiCallGateOptions | Date = {},
): Promise<void> {
  const normalized = options instanceof Date ? { now: options } : options ?? {};
  const now = normalized.now ?? new Date();
  const model = normalized.model ?? (await resolveGenerationModel(db, userId));

  await assertNotRateLimited(db, userId);
  await assertFreeTierAllowed(db, userId, model, now);
  await assertWithinMonthlyQuota(db, userId, normalized.orgId, now);
}

/**
 * Soft gate for best-effort AI calls (embeddings on task create/rename,
 * the backfill cron): true when neither the per-minute budget, free-tier
 * guards, nor the monthly credit quota is exhausted. Never throws —
 * callers skip the AI call and move on when this is false.
 */
export async function canAttemptSoftAiCall(
  db: AppDb,
  userId: string,
  options: AiCallGateOptions | Date = {},
): Promise<boolean> {
  const normalized = options instanceof Date ? { now: options } : options ?? {};
  const now = normalized.now ?? new Date();
  const model = normalized.model ?? (await resolveGenerationModel(db, userId));

  const limited = await checkSoftRateLimit(db, userId);
  if (limited) return false;
  if (!(await canAttemptFreeTier(db, userId, model, now))) return false;
  return hasMonthlyCreditsRemaining(db, userId, normalized.orgId, now);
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
