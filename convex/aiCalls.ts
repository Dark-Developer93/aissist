import { v } from "convex/values";

import { internalMutation, internalQuery, query } from "./_generated/server";
import { handleUserId } from "./auth";
import { aiCallFields, type AiFeature } from "./lib/aiCallSchema";
import { computeAiCallStats, type AiCallStats } from "./lib/aiStats";

const LIST_MAX = 200;
const STATS_WINDOW_DAYS = 30;
const STATS_MAX_ROWS = 2000;

export const record = internalMutation({
  args: aiCallFields,
  handler: async (ctx, args) => {
    await ctx.db.insert("aiCalls", args);
  },
});

/** Generation calls the user made since `sinceMs` (for the rate limiter). */
export const generationWindow = internalQuery({
  args: { userId: v.id("users"), sinceMs: v.number() },
  handler: async (ctx, { userId, sinceMs }) => {
    const rows = await ctx.db
      .query("aiCalls")
      .withIndex("by_user", (q) =>
        q.eq("userId", userId).gt("_creationTime", sinceMs),
      )
      .collect();
    const generations = rows.filter((row) => row.operation === "generate");
    return {
      count: generations.length,
      oldest: generations[0]?._creationTime ?? null,
    };
  },
});

/** The signed-in user's most recent AI calls, newest first. */
export const listMine = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, { limit }) => {
    const userId = await handleUserId(ctx);
    if (!userId) return [];
    const take = Math.min(Math.max(1, Math.floor(limit ?? 50)), LIST_MAX);
    const rows = await ctx.db
      .query("aiCalls")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .order("desc")
      .take(take);
    return rows.map(({ userId: _owner, ...row }) => row);
  },
});

export interface FeatureStats extends AiCallStats {
  feature: AiFeature;
}

/** Totals for the activity page: overall and per feature, last 30 days. */
export const statsMine = query({
  args: {},
  handler: async (
    ctx,
  ): Promise<{
    windowDays: number;
    overall: AiCallStats;
    byFeature: FeatureStats[];
    truncated: boolean;
  } | null> => {
    const userId = await handleUserId(ctx);
    if (!userId) return null;
    const since = Date.now() - STATS_WINDOW_DAYS * 24 * 60 * 60 * 1000;
    const rows = await ctx.db
      .query("aiCalls")
      .withIndex("by_user", (q) =>
        q.eq("userId", userId).gt("_creationTime", since),
      )
      .order("desc")
      .take(STATS_MAX_ROWS);
    const features = [...new Set(rows.map((row) => row.feature))];
    return {
      windowDays: STATS_WINDOW_DAYS,
      overall: computeAiCallStats(rows),
      byFeature: features
        .map((feature) => ({
          feature,
          ...computeAiCallStats(rows.filter((row) => row.feature === feature)),
        }))
        .sort((a, b) => b.count - a.count),
      truncated: rows.length === STATS_MAX_ROWS,
    };
  },
});
