import { and, desc, eq, gte, lt, sql } from "drizzle-orm";

import type { AppDb } from "@/db/client";
import { aiCalls, aiUsageMonthly, user } from "@/db/schema";
import { formatUsdFromMicro } from "@/lib/admin/stats";
import { monthKey } from "@/lib/ai/quota";
import {
  getAdminFreeTierToday,
  type AdminFreeTierToday,
} from "@/lib/data/freeTierGuard";

export type MonthlyUsageBreakdown = {
  month: string;
  byUser: Array<{
    userId: string;
    email: string;
    name: string | null;
    plan: string;
    creditsUsed: number;
    costMicroUsd: number;
    costUsd: string;
    callCount: number;
  }>;
  byFeature: Array<{
    feature: string;
    calls: number;
    credits: number;
    costMicroUsd: number;
    costUsd: string;
  }>;
  byModel: Array<{
    model: string;
    calls: number;
    credits: number;
    costMicroUsd: number;
    costUsd: string;
  }>;
  totals: {
    creditsUsed: number;
    costMicroUsd: number;
    costUsd: string;
    callCount: number;
    users: number;
  };
  /** Free Google tier: today's Pacific-day requests vs project RPD. */
  freeTierToday: AdminFreeTierToday;
};

/**
 * Current (or given) UTC month: cost and credits rolled up by user, feature,
 * and model for the admin usage dashboard.
 */
export async function getAdminMonthlyUsage(
  db: AppDb,
  options: { month?: string; now?: Date } = {},
): Promise<MonthlyUsageBreakdown> {
  const now = options.now ?? new Date();
  const month = options.month ?? monthKey(now);
  const [yearStr, monthStr] = month.split("-");
  const year = Number(yearStr);
  const monthIndex = Number(monthStr) - 1;
  const monthStart = new Date(Date.UTC(year, monthIndex, 1));
  const monthEnd = new Date(Date.UTC(year, monthIndex + 1, 1));

  const userRows = await db
    .select({
      userId: aiUsageMonthly.userId,
      creditsUsed: aiUsageMonthly.creditsUsed,
      costMicroUsd: aiUsageMonthly.costMicroUsd,
      callCount: aiUsageMonthly.callCount,
      email: user.email,
      name: user.name,
      plan: user.plan,
    })
    .from(aiUsageMonthly)
    .leftJoin(user, eq(aiUsageMonthly.userId, user.id))
    .where(eq(aiUsageMonthly.month, month))
    .orderBy(desc(aiUsageMonthly.costMicroUsd));

  const inMonth = and(
    gte(aiCalls.createdAt, monthStart),
    lt(aiCalls.createdAt, monthEnd),
  );

  const featureRows = await db
    .select({
      feature: aiCalls.feature,
      calls: sql<number>`count(*)::int`,
      credits: sql<number>`coalesce(sum(${aiCalls.credits}), 0)::int`,
      costMicroUsd: sql<number>`coalesce(sum(${aiCalls.costMicroUsd}), 0)::int`,
    })
    .from(aiCalls)
    .where(inMonth)
    .groupBy(aiCalls.feature)
    .orderBy(sql`coalesce(sum(${aiCalls.costMicroUsd}), 0) desc`);

  const modelRows = await db
    .select({
      model: aiCalls.model,
      calls: sql<number>`count(*)::int`,
      credits: sql<number>`coalesce(sum(${aiCalls.credits}), 0)::int`,
      costMicroUsd: sql<number>`coalesce(sum(${aiCalls.costMicroUsd}), 0)::int`,
    })
    .from(aiCalls)
    .where(inMonth)
    .groupBy(aiCalls.model)
    .orderBy(sql`coalesce(sum(${aiCalls.costMicroUsd}), 0) desc`);

  const byUser = userRows.map((row) => ({
    userId: row.userId,
    email: row.email ?? "(deleted user)",
    name: row.name ?? null,
    plan: row.plan ?? "free",
    creditsUsed: Number(row.creditsUsed),
    costMicroUsd: Number(row.costMicroUsd),
    costUsd: formatUsdFromMicro(Number(row.costMicroUsd)),
    callCount: Number(row.callCount),
  }));

  const totals = byUser.reduce(
    (acc, row) => {
      acc.creditsUsed += row.creditsUsed;
      acc.costMicroUsd += row.costMicroUsd;
      acc.callCount += row.callCount;
      return acc;
    },
    { creditsUsed: 0, costMicroUsd: 0, callCount: 0 },
  );

  const freeTierToday = await getAdminFreeTierToday(db, now);

  return {
    month,
    byUser,
    byFeature: featureRows.map((row) => ({
      feature: row.feature,
      calls: Number(row.calls),
      credits: Number(row.credits),
      costMicroUsd: Number(row.costMicroUsd),
      costUsd: formatUsdFromMicro(Number(row.costMicroUsd)),
    })),
    byModel: modelRows.map((row) => ({
      model: row.model,
      calls: Number(row.calls),
      credits: Number(row.credits),
      costMicroUsd: Number(row.costMicroUsd),
      costUsd: formatUsdFromMicro(Number(row.costMicroUsd)),
    })),
    totals: {
      ...totals,
      costUsd: formatUsdFromMicro(totals.costMicroUsd),
      users: byUser.length,
    },
    freeTierToday,
  };
}
