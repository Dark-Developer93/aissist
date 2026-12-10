import { NextResponse } from "next/server";
import { and, eq, gte, lt, sql } from "drizzle-orm";

import { assertRuntimeDatabase, getDb } from "@/db/client";
import { aiCalls, aiUsageMonthly } from "@/db/schema";
import { createId } from "@/lib/ids";

export const runtime = "nodejs";

/** Roll up previous UTC month into `ai_usage_monthly` (idempotent upsert). */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    assertRuntimeDatabase();
    const db = getDb();
    const now = new Date();
    const monthStart = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1),
    );
    const monthEnd = new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
    );
    const monthKey = monthStart.toISOString().slice(0, 7);

    const aggregates = await db
      .select({
        userId: aiCalls.userId,
        callCount: sql<number>`count(*)::int`,
        costMicroUsd: sql<number>`coalesce(sum(${aiCalls.costMicroUsd}), 0)::int`,
        creditsUsed: sql<number>`coalesce(sum(${aiCalls.credits}), 0)::int`,
      })
      .from(aiCalls)
      .where(
        and(
          gte(aiCalls.createdAt, monthStart),
          lt(aiCalls.createdAt, monthEnd),
        ),
      )
      .groupBy(aiCalls.userId);

    await Promise.all(
      aggregates.map(async (row) => {
        const existing = await db
          .select()
          .from(aiUsageMonthly)
          .where(
            and(
              eq(aiUsageMonthly.userId, row.userId),
              eq(aiUsageMonthly.month, monthKey),
            ),
          )
          .limit(1);

        if (existing[0]) {
          await db
            .update(aiUsageMonthly)
            .set({
              callCount: row.callCount,
              costMicroUsd: row.costMicroUsd,
              creditsUsed: row.creditsUsed,
              updatedAt: new Date(),
            })
            .where(eq(aiUsageMonthly.id, existing[0].id));
          return;
        }

        await db.insert(aiUsageMonthly).values({
          id: createId("usage"),
          userId: row.userId,
          month: monthKey,
          callCount: row.callCount,
          costMicroUsd: row.costMicroUsd,
          creditsUsed: row.creditsUsed,
        });
      }),
    );

    return NextResponse.json({
      ok: true,
      month: monthKey,
      users: aggregates.length,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Cron failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
