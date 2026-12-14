import { and, eq, gte, lt, sql } from "drizzle-orm";

import type { AppDb } from "@/db/client";
import {
  aiCalls,
  aiUsageMonthly,
  orgMembers,
  orgs,
  user,
  userPlanEnum,
} from "@/db/schema";
import { freeMonthlyCreditsFromDailyCaps } from "@/lib/ai/freeTier";
import type { AccessContext } from "@/lib/data/access";

export type UserPlan = (typeof userPlanEnum.enumValues)[number];

/**
 * Monthly AI credits per plan. Team and Business are per-seat and pooled
 * across an org when calls are made in an org workspace (see
 * `getOrgMonthlyUsage` / `assertWithinMonthlyQuota`).
 *
 * Free is capped by Google free-tier daily share on flash-lite (Free users
 * generate there when GEMINI_FREE_TIER=true): 500 RPD × 5% = 25/day × 30 =
 * 750 credits ceiling (min 1 credit/call). We keep Free at 200 so monthly
 * credits stay under that envelope.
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
  /** Present when usage is scoped to an organization pool. */
  orgId?: string;
  memberCreditsUsed?: number;
  memberCreditsLimit?: number | null;
}

function isUserPlan(value: unknown): value is UserPlan {
  return (userPlanEnum.enumValues as readonly string[]).includes(
    value as string,
  );
}

function monthBounds(now: Date): { start: Date; end: Date; month: string } {
  const month = monthKey(now);
  const [year, mon] = month.split("-").map(Number);
  const start = new Date(Date.UTC(year, mon - 1, 1));
  const end = new Date(Date.UTC(year, mon, 1));
  return { start, end, month };
}

/**
 * Current-month AI credit usage for `userId`: plan limit from `user.plan`,
 * credits used from the `ai_usage_monthly` rollup (kept in sync in the
 * same transaction as every personal `ai_calls` insert — see
 * `lib/data/aiCalls.ts`). A missing rollup row reads as 0 used.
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

async function sumOrgCredits(
  db: AppDb,
  orgId: string,
  start: Date,
  end: Date,
  userId?: string,
): Promise<number> {
  const conditions = [
    eq(aiCalls.orgId, orgId),
    gte(aiCalls.createdAt, start),
    lt(aiCalls.createdAt, end),
  ];
  if (userId) {
    conditions.push(eq(aiCalls.userId, userId));
  }
  const [row] = await db
    .select({
      total: sql<number>`coalesce(sum(${aiCalls.credits}), 0)::int`,
    })
    .from(aiCalls)
    .where(and(...conditions));
  return row?.total ?? 0;
}

/**
 * Org-workspace usage: pooled credits = plan × seats, plus optional
 * per-member cap (member override → org default → none).
 */
export async function getOrgMonthlyUsage(
  db: AppDb,
  access: AccessContext,
  now: Date = new Date(),
): Promise<MonthlyUsage> {
  if (!access.orgId) {
    return getMonthlyUsage(db, access.userId, now);
  }

  const { start, end, month } = monthBounds(now);
  const [orgRow] = await db
    .select({
      plan: orgs.plan,
      seats: orgs.seats,
      aiCap: orgs.aiCap,
    })
    .from(orgs)
    .where(eq(orgs.id, access.orgId))
    .limit(1);

  const plan = isUserPlan(orgRow?.plan) ? orgRow.plan : "team";
  const seats = Math.max(1, orgRow?.seats ?? 1);
  const creditsLimit = creditsLimitForPlan(plan, seats);
  const creditsUsed = await sumOrgCredits(db, access.orgId, start, end);

  const [memberRow] = await db
    .select({ aiCap: orgMembers.aiCap })
    .from(orgMembers)
    .where(
      and(
        eq(orgMembers.orgId, access.orgId),
        eq(orgMembers.userId, access.userId),
      ),
    )
    .limit(1);

  const memberCreditsLimit =
    memberRow?.aiCap ?? orgRow?.aiCap ?? access.memberAiCap ?? null;
  const memberCreditsUsed = await sumOrgCredits(
    db,
    access.orgId,
    start,
    end,
    access.userId,
  );

  const poolRemaining = Math.max(0, creditsLimit - creditsUsed);
  const memberRemaining =
    memberCreditsLimit === null
      ? poolRemaining
      : Math.max(0, memberCreditsLimit - memberCreditsUsed);

  return {
    plan,
    month,
    creditsUsed,
    creditsLimit,
    remaining: Math.min(poolRemaining, memberRemaining),
    resetsAt: nextMonthStart(now),
    orgId: access.orgId,
    memberCreditsUsed,
    memberCreditsLimit,
  };
}

/** Workspace-aware usage: personal plan or org pool. */
export async function getWorkspaceMonthlyUsage(
  db: AppDb,
  access: AccessContext,
  now: Date = new Date(),
): Promise<MonthlyUsage> {
  if (access.orgId) {
    return getOrgMonthlyUsage(db, access, now);
  }
  return getMonthlyUsage(db, access.userId, now);
}

/** Thrown by `assertWithinMonthlyQuota` when the caller is out of credits. */
export class QuotaExceededError extends Error {
  readonly creditsUsed: number;

  readonly creditsLimit: number;

  readonly resetsAt: Date;

  constructor(usage: MonthlyUsage) {
    const scope = usage.orgId ? "organization's" : "";
    const prefix = usage.orgId
      ? `Your ${scope} AI credit pool is exhausted`
      : `You've used all ${usage.creditsLimit} AI credits for this month`;
    const detail = usage.orgId
      ? ` (${usage.creditsUsed}/${usage.creditsLimit} pooled`
      : "";
    const memberNote =
      usage.orgId &&
      usage.memberCreditsLimit != null &&
      (usage.memberCreditsUsed ?? 0) >= usage.memberCreditsLimit
        ? `; your personal cap of ${usage.memberCreditsLimit} is also reached`
        : "";
    super(
      usage.orgId
        ? `${prefix}${detail}${memberNote}). More become available on ${formatResetDate(usage.resetsAt)}.`
        : `${prefix}. More become available on ${formatResetDate(usage.resetsAt)}.`,
    );
    this.name = "QuotaExceededError";
    this.creditsUsed = usage.creditsUsed;
    this.creditsLimit = usage.creditsLimit;
    this.resetsAt = usage.resetsAt;
  }
}

/**
 * Throws `QuotaExceededError` when there are no monthly credits left.
 * Pass `orgId` to charge the org pool instead of the personal plan.
 */
export async function assertWithinMonthlyQuota(
  db: AppDb,
  userId: string,
  orgId?: string | null,
  now: Date = new Date(),
): Promise<MonthlyUsage> {
  const usage = orgId
    ? await getOrgMonthlyUsage(
        db,
        {
          userId,
          orgId,
          role: "member",
          orgName: null,
          orgPlan: null,
          orgSeats: null,
          orgAiCap: null,
          memberAiCap: null,
        },
        now,
      )
    : await getMonthlyUsage(db, userId, now);
  if (usage.remaining <= 0) {
    throw new QuotaExceededError(usage);
  }
  return usage;
}

/** Soft check for best-effort AI calls (embeddings): never throws. */
export async function hasMonthlyCreditsRemaining(
  db: AppDb,
  userId: string,
  orgId?: string | null,
  now: Date = new Date(),
): Promise<boolean> {
  if (orgId) {
    const usage = await getOrgMonthlyUsage(
      db,
      {
        userId,
        orgId,
        role: "member",
        orgName: null,
        orgPlan: null,
        orgSeats: null,
        orgAiCap: null,
        memberAiCap: null,
      },
      now,
    );
    return usage.remaining > 0;
  }
  const usage = await getMonthlyUsage(db, userId, now);
  return usage.remaining > 0;
}

/** Personal rollup rows ignore org-scoped calls (those only hit ai_calls). */
export function isPersonalAiCall(orgId: string | null | undefined): boolean {
  return orgId == null;
}
