import { ConvexError, v } from "convex/values";

import { internalMutation, internalQuery, query } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { viewerIsAdminUser } from "./admin";
import { handleUserId } from "./auth";
import { aiCallFields, type AiFeature } from "./lib/aiCallSchema";
import { computeAiCallStats, type AiCallStats } from "./lib/aiStats";

const LIST_MAX = 200;
const STATS_WINDOW_DAYS = 30;
const STATS_MAX_ROWS = 2000;
const USERS_MAX = 50;

export const record = internalMutation({
  args: aiCallFields,
  handler: async (ctx, args) => {
    await ctx.db.insert("aiCalls", args);
  },
});

/**
 * Gemini calls (generate + embed) the user made since `sinceMs`. Used by the
 * shared free-tier rate limiter so search/suggest count toward the same
 * budget as /ai/chat and /ai/capture.
 */
export const generationWindow = internalQuery({
  args: { userId: v.id("users"), sinceMs: v.number() },
  handler: async (ctx, { userId, sinceMs }) => {
    const rows = await ctx.db
      .query("aiCalls")
      .withIndex("by_user", (q) =>
        q.eq("userId", userId).gt("_creationTime", sinceMs),
      )
      .collect();
    return {
      count: rows.length,
      oldest: rows[0]?._creationTime ?? null,
    };
  },
});

export interface ActivityUser {
  userId: Id<"users">;
  email: string;
  name?: string;
}

/**
 * Admin-only list of recent AI calls from every user, newest first, with an
 * optional filter by user. Non-admins get an "unauthorized" error; the UI
 * never sees this data unless the server allows it.
 *
 * Listing across users uses Convex's built-in ordering by _creationTime
 * (newest first), so no extra index is needed; a single user is read through
 * the by_user index.
 */
export const listForAdmin = query({
  args: { limit: v.optional(v.number()), userId: v.optional(v.id("users")) },
  handler: async (ctx, { limit, userId }) => {
    if (!(await viewerIsAdminUser(ctx))) {
      throw new ConvexError({ code: "unauthorized", message: "Admin only" });
    }
    const take = Math.min(Math.max(1, Math.floor(limit ?? 50)), LIST_MAX);
    const rows = userId
      ? await ctx.db
          .query("aiCalls")
          .withIndex("by_user", (q) => q.eq("userId", userId))
          .order("desc")
          .take(take)
      : await ctx.db.query("aiCalls").order("desc").take(take);

    const users = new Map<string, ActivityUser>();
    const loadUser = async (id: Id<"users">): Promise<ActivityUser> => {
      const cached = users.get(id);
      if (cached) return cached;
      const doc = await ctx.db.get(id);
      const user: ActivityUser = {
        userId: id,
        email: doc?.email ?? "(deleted user)",
        name: doc?.name,
      };
      users.set(id, user);
      return user;
    };

    const calls = [];
    for (const { userId: owner, ...row } of rows) {
      // eslint-disable-next-line no-await-in-loop
      calls.push({ ...row, user: await loadUser(owner) });
    }

    // Users to offer in the filter: those with calls in the recent list,
    // plus the selected one.
    const filterUsers = new Map<string, ActivityUser>();
    for (const call of calls) filterUsers.set(call.user.userId, call.user);
    if (userId) filterUsers.set(userId, await loadUser(userId));

    return {
      calls,
      users: [...filterUsers.values()]
        .sort((a, b) => a.email.localeCompare(b.email))
        .slice(0, USERS_MAX),
    };
  },
});

export interface FeatureStats extends AiCallStats {
  feature: AiFeature;
}

/** Admin-only totals across all users (or one user): overall and per feature, last 30 days. */
export const statsForAdmin = query({
  args: { userId: v.optional(v.id("users")) },
  handler: async (
    ctx,
    { userId },
  ): Promise<{
    windowDays: number;
    overall: AiCallStats;
    byFeature: FeatureStats[];
    truncated: boolean;
    users: number;
  }> => {
    if (!(await viewerIsAdminUser(ctx))) {
      throw new ConvexError({ code: "unauthorized", message: "Admin only" });
    }
    const since = Date.now() - STATS_WINDOW_DAYS * 24 * 60 * 60 * 1000;
    const rows = userId
      ? await ctx.db
          .query("aiCalls")
          .withIndex("by_user", (q) =>
            q.eq("userId", userId).gt("_creationTime", since),
          )
          .order("desc")
          .take(STATS_MAX_ROWS)
      : await ctx.db
          .query("aiCalls")
          .order("desc")
          .filter((q) => q.gt(q.field("_creationTime"), since))
          .take(STATS_MAX_ROWS);
    const features = [...new Set(rows.map((row) => row.feature))];
    return {
      windowDays: STATS_WINDOW_DAYS,
      users: new Set(rows.map((row) => row.userId)).size,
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
