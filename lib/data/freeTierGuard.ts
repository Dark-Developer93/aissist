import { and, count, desc, eq, gte, sql } from "drizzle-orm";

import type { AppDb } from "@/db/client";
import { aiCalls, user } from "@/db/schema";
import { GENERATION_MODEL } from "@/convex/lib/gemini";
import { isAdminRole } from "@/lib/admin/roles";
import {
  DailyFreeLimitError,
  FreeTierBusyError,
  freeTierTrackedModels,
  getModelFreeTierLimits,
  globalRpdGuardLimit,
  globalRpmGuardLimit,
  isGeminiFreeTierEnabled,
  nextPacificMidnight,
  pacificDayKey,
  pacificDayStart,
  perUserDailyCap,
} from "@/lib/ai/freeTier";
import { RATE_WINDOW_MS } from "@/convex/lib/rateLimit";

async function countCallsSince(
  db: AppDb,
  options: { model: string; since: Date; userId?: string },
): Promise<number> {
  const conditions = [
    eq(aiCalls.model, options.model),
    gte(aiCalls.createdAt, options.since),
  ];
  if (options.userId) {
    conditions.push(eq(aiCalls.userId, options.userId));
  }
  const rows = await db
    .select({ value: count() })
    .from(aiCalls)
    .where(and(...conditions));
  return Number(rows[0]?.value ?? 0);
}

async function viewerIsAdminUser(db: AppDb, userId: string): Promise<boolean> {
  const [row] = await db
    .select({ role: user.role })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  return isAdminRole(row?.role);
}

export type FreeTierUsageSnapshot = {
  enabled: boolean;
  model: string;
  usedToday: number;
  dailyCap: number;
  remainingToday: number;
  resetsAt: Date;
  pacificDay: string;
};

/**
 * Today's Free-tier request budget for the primary generation model
 * (shown in the usage meter). Admins still see the Free-user cap for
 * visibility; enforcement bypasses only the per-user throw.
 */
export async function getFreeTierUsageForUser(
  db: AppDb,
  userId: string,
  now: Date = new Date(),
  model: string = GENERATION_MODEL,
): Promise<FreeTierUsageSnapshot> {
  const enabled = isGeminiFreeTierEnabled();
  const dailyCap = perUserDailyCap(model);
  const resetsAt = nextPacificMidnight(now);
  if (!enabled) {
    return {
      enabled: false,
      model,
      usedToday: 0,
      dailyCap,
      remainingToday: dailyCap,
      resetsAt,
      pacificDay: pacificDayKey(now),
    };
  }
  const usedToday = await countCallsSince(db, {
    model,
    since: pacificDayStart(now),
    userId,
  });
  return {
    enabled: true,
    model,
    usedToday,
    dailyCap,
    remainingToday: Math.max(0, dailyCap - usedToday),
    resetsAt,
    pacificDay: pacificDayKey(now),
  };
}

export type AdminFreeTierToday = {
  pacificDay: string;
  resetsAt: string;
  byModel: Array<{
    model: string;
    calls: number;
    projectRpd: number;
    guardLimit: number;
    rpm: number;
    rpmGuardLimit: number;
  }>;
  topUsers: Array<{
    userId: string;
    email: string;
    name: string | null;
    calls: number;
  }>;
};

/** Admin dashboard: today's requests per model vs project RPD + top users. */
export async function getAdminFreeTierToday(
  db: AppDb,
  now: Date = new Date(),
): Promise<AdminFreeTierToday> {
  const since = pacificDayStart(now);
  const models = freeTierTrackedModels();

  const byModel = await Promise.all(
    models.map(async (model) => {
      const calls = await countCallsSince(db, { model, since });
      const limits = getModelFreeTierLimits(model);
      return {
        model,
        calls,
        projectRpd: limits.rpd,
        guardLimit: globalRpdGuardLimit(model),
        rpm: limits.rpm,
        rpmGuardLimit: globalRpmGuardLimit(model),
      };
    }),
  );

  const topRows = await db
    .select({
      userId: aiCalls.userId,
      email: user.email,
      name: user.name,
      calls: sql<number>`count(*)::int`,
    })
    .from(aiCalls)
    .leftJoin(user, eq(aiCalls.userId, user.id))
    .where(gte(aiCalls.createdAt, since))
    .groupBy(aiCalls.userId, user.email, user.name)
    .orderBy(desc(sql`count(*)`))
    .limit(10);

  return {
    pacificDay: pacificDayKey(now),
    resetsAt: nextPacificMidnight(now).toISOString(),
    byModel,
    topUsers: topRows.map((row) => ({
      userId: row.userId,
      email: row.email ?? "(deleted user)",
      name: row.name ?? null,
      calls: Number(row.calls),
    })),
  };
}

/**
 * Neon free-tier gate. No-op when GEMINI_FREE_TIER is disabled.
 * Order: global RPM → global RPD → per-user daily (admins skip).
 */
export async function assertFreeTierAllowed(
  db: AppDb,
  userId: string,
  model: string,
  now: Date = new Date(),
): Promise<void> {
  if (!isGeminiFreeTierEnabled()) return;

  const minuteSince = new Date(now.getTime() - RATE_WINDOW_MS);
  const rpmUsed = await countCallsSince(db, {
    model,
    since: minuteSince,
  });
  const rpmLimit = globalRpmGuardLimit(model);
  if (rpmUsed >= rpmLimit) {
    throw new FreeTierBusyError({
      model,
      reason: "rpm",
      retryAfterSeconds: 60,
    });
  }

  const dayStart = pacificDayStart(now);
  const rpdUsed = await countCallsSince(db, { model, since: dayStart });
  const rpdLimit = globalRpdGuardLimit(model);
  if (rpdUsed >= rpdLimit) {
    throw new FreeTierBusyError({
      model,
      reason: "rpd",
      retryAfterSeconds: 60,
    });
  }

  const isAdmin = await viewerIsAdminUser(db, userId);
  if (isAdmin) return;

  const [planRow] = await db
    .select({ plan: user.plan })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  // Paid plans are not expected on free Gemini forever; still apply the
  // per-user share only to plan `free` so an admin-promoted Pro account
  // isn't capped at 5% while payments are deferred.
  if (planRow?.plan && planRow.plan !== "free") return;

  const userUsed = await countCallsSince(db, {
    model,
    since: dayStart,
    userId,
  });
  const userCap = perUserDailyCap(model);
  if (userUsed >= userCap) {
    throw new DailyFreeLimitError({
      model,
      used: userUsed,
      limit: userCap,
      resetsAt: nextPacificMidnight(now),
    });
  }
}

/** Soft check for embeddings / best-effort AI — never throws. */
export async function canAttemptFreeTier(
  db: AppDb,
  userId: string,
  model: string,
  now: Date = new Date(),
): Promise<boolean> {
  try {
    await assertFreeTierAllowed(db, userId, model, now);
    return true;
  } catch (error) {
    if (
      error instanceof FreeTierBusyError ||
      error instanceof DailyFreeLimitError
    ) {
      return false;
    }
    throw error;
  }
}
