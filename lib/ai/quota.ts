import { and, eq } from "drizzle-orm";

import type { AppDb } from "@/db/client";
import { aiUsageMonthly, user, userPlanEnum } from "@/db/schema";
import { freeMonthlyCreditsFromDailyCaps } from "@/lib/ai/freeTier";

export type UserPlan = (typeof userPlanEnum.enumValues)[number];

/**
 * Monthly AI credits per plan. Team and Business are per-seat; there is no
 * org/seat model yet (payments are deferred), so every account is treated
 * as 1 seat today — see `creditsLimitForPlan`'s `seats` param for the hook
 * a future org feature would use.
 *
 * Free is capped by Google free-tier daily share: PLACEHOLDER flash RPD 250
 * × 5% = 12 requests/day × 30 = 360 credits ceiling (min 1 credit/call).
 * We keep Free at 200 so monthly credits stay comfortably under that
 * envelope while the shared project RPD is still the binding constraint.
 */
const FREE_MONTHLY_CREDITS = Math.min(200, freeMonthlyCreditsFromDailyCaps());

export const PLAN_MONTHLY_CREDITS: Record<UserPlan, number> = {
  free: FREE_MONTHLY_CREDITS,
  pro: 2500,
  team: 2500,
  business: 5000,
};

export function creditsLimitForPlan(plan: UserPlan, seats = 1): number {
  return PLAN_MONTHLY_CREDITS[plan] * Math.max(1, Math.floor(seats));
}

/** UTC calendar month key, e.g. "2026-12" — matches `aiUsageMonthly.month`. */
export function monthKey(now: Date = new Date()): string {
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

/** Start of the next UTC calendar month — when the credit balance resets. */
export function nextMonthStart(now: Date = new Date()): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));
}

export function formatResetDate(resetsAt: Date): string {
  return resetsAt.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export interface MonthlyUsage {
  plan: UserPlan;
  month: string;
  creditsUsed: number;
  creditsLimit: number;
  remaining: number;
  resetsAt: Date;
}

function isUserPlan(value: unknown): value is UserPlan {
  return (userPlanEnum.enumValues as readonly string[]).includes(
    value as string,
  );
}

/**
 * Current-month AI credit usage for `userId`: plan limit from `user.plan`,
 * credits used from the `ai_usage_monthly` rollup (kept in sync in the
 * same transaction as every `ai_calls` insert — see `lib/data/aiCalls.ts`).
 * A missing rollup row (no AI calls yet this month) reads as 0 used.
 */
export async function getMonthlyUsage(
  db: AppDb,
  userId: string,
  now: Date = new Date(),
): Promise<MonthlyUsage> {
  const month = monthKey(now);

  const [userRow] = await db
    .select({ plan: user.plan })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  const plan = isUserPlan(userRow?.plan) ? userRow.plan : "free";

  const [usageRow] = await db
    .select({ creditsUsed: aiUsageMonthly.creditsUsed })
    .from(aiUsageMonthly)
    .where(
      and(eq(aiUsageMonthly.userId, userId), eq(aiUsageMonthly.month, month)),
    )
    .limit(1);
  const creditsUsed = usageRow?.creditsUsed ?? 0;

  const creditsLimit = creditsLimitForPlan(plan);
  return {
    plan,
    month,
    creditsUsed,
    creditsLimit,
    remaining: Math.max(0, creditsLimit - creditsUsed),
    resetsAt: nextMonthStart(now),
  };
}

/** Thrown by `assertWithinMonthlyQuota` when the caller is out of credits. */
export class QuotaExceededError extends Error {
  readonly creditsUsed: number;

  readonly creditsLimit: number;

  readonly resetsAt: Date;

  constructor(usage: MonthlyUsage) {
    super(
      `You've used all ${usage.creditsLimit} AI credits for this month. ` +
        `More become available on ${formatResetDate(usage.resetsAt)}.`,
    );
    this.name = "QuotaExceededError";
    this.creditsUsed = usage.creditsUsed;
    this.creditsLimit = usage.creditsLimit;
    this.resetsAt = usage.resetsAt;
  }
}

/** Throws `QuotaExceededError` when `userId` has no monthly credits left. */
export async function assertWithinMonthlyQuota(
  db: AppDb,
  userId: string,
  now: Date = new Date(),
): Promise<MonthlyUsage> {
  const usage = await getMonthlyUsage(db, userId, now);
  if (usage.remaining <= 0) {
    throw new QuotaExceededError(usage);
  }
  return usage;
}

/** Soft check for best-effort AI calls (embeddings): never throws. */
export async function hasMonthlyCreditsRemaining(
  db: AppDb,
  userId: string,
  now: Date = new Date(),
): Promise<boolean> {
  const usage = await getMonthlyUsage(db, userId, now);
  return usage.remaining > 0;
}
