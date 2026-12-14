import { and, count, desc, eq, gte, sql } from "drizzle-orm";

import type { AppDb } from "@/db/client";
import { aiCalls, user } from "@/db/schema";
import { FALLBACK_GENERATION_MODEL } from "@/convex/lib/gemini";
import { isAdminRole } from "@/lib/admin/roles";
import {
  DailyFreeLimitError,
  FreeTierBusyError,
  freeTierTrackedModels,
  generationModelForCaller,
  getModelFreeTierLimits,
  globalRpdGuardLimit,
  globalRpmGuardLimit,
  globalTpmGuardLimit,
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
    // A user's own allowance counts requests, not Gemini calls: the tool
    // rounds of one Ask AI question share a turn id and count once.
    const rows = await db
      .select({
        value: sql<number>`count(distinct coalesce(${aiCalls.turnId}, ${aiCalls.id}))::int`,
      })
      .from(aiCalls)
      .where(and(...conditions));
    return Number(rows[0]?.value ?? 0);
  }
  // Project-wide guards count every call: that's what Gemini rate-limits.
  const rows = await db
    .select({ value: count() })
    .from(aiCalls)
    .where(and(...conditions));
  return Number(rows[0]?.value ?? 0);
}

/** Tokens used for `model` in the window (input + output; nulls as 0). */
async function sumTokensSince(
  db: AppDb,
  options: { model: string; since: Date },
): Promise<number> {
  const rows = await db
    .select({
      value: sql<number>`coalesce(sum(coalesce(${aiCalls.inputTokens}, 0) + coalesce(${aiCalls.outputTokens}, 0)), 0)::int`,
    })
    .from(aiCalls)
    .where(
      and(
        eq(aiCalls.model, options.model),
        gte(aiCalls.createdAt, options.since),
      ),
    );
  return Number(rows[0]?.value ?? 0);
}

async function loadCallerContext(
  db: AppDb,
  userId: string,
): Promise<{ isAdmin: boolean; plan: string | null }> {
  const [row] = await db
    .select({ role: user.role, plan: user.plan })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  return {
    isAdmin: isAdminRole(row?.role),
    plan: row?.plan ?? null,
  };
}

/** Neon generation model for this caller (flash vs flash-lite). */
export async function resolveGenerationModel(
  db: AppDb,
  userId: string,
): Promise<string> {
  const { isAdmin, plan } = await loadCallerContext(db, userId);
  return generationModelForCaller({ plan, isAdmin });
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
 * Today's Free-tier request budget for the caller's generation model
 * (flash-lite for Free users; flash for admins/paid). Shown in the meter.
 */
export async function getFreeTierUsageForUser(
  db: AppDb,
  userId: string,
  options: { now?: Date; model?: string } = {},
): Promise<FreeTierUsageSnapshot> {
  const now = options.now ?? new Date();
  const resolved =
    options.model ??
    (await resolveGenerationModel(db, userId).catch(
      () => FALLBACK_GENERATION_MODEL,
    ));
  const enabled = isGeminiFreeTierEnabled();
  const dailyCap = perUserDailyCap(resolved);
  const resetsAt = nextPacificMidnight(now);
  if (!enabled) {
    return {
      enabled: false,
      model: resolved,
      usedToday: 0,
      dailyCap,
      remainingToday: dailyCap,
      resetsAt,
      pacificDay: pacificDayKey(now),
    };
  }
  const usedToday = await countCallsSince(db, {
    model: resolved,
    since: pacificDayStart(now),
    userId,
  });
  return {
    enabled: true,
    model: resolved,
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
    tpm: number;
    tpmGuardLimit: number;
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
        tpm: limits.tpm,
        tpmGuardLimit: globalTpmGuardLimit(model),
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
 * Order: global RPM → global TPM → global RPD → per-user daily (admins skip).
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

  const tpmUsed = await sumTokensSince(db, { model, since: minuteSince });
  const tpmLimit = globalTpmGuardLimit(model);
  if (tpmUsed >= tpmLimit) {
    throw new FreeTierBusyError({
      model,
      reason: "tpm",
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

  const { isAdmin, plan } = await loadCallerContext(db, userId);
  if (isAdmin) return;

  // Paid plans are not expected on free Gemini forever; still apply the
  // per-user share only to plan `free` so an admin-promoted Pro account
  // isn't capped at 5% while payments are deferred.
  if (plan && plan !== "free") return;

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
