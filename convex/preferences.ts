import { v } from "convex/values";

import { mutation, query } from "./_generated/server";
import {
  applyPreferencesPatch,
  buildUserDataExport,
  resolvePreferences,
} from "./lib/preferences";
import { getAuthUserId, getOwnedUserPreferences } from "./lib/ownership";

const themeValidator = v.union(
  v.literal("light"),
  v.literal("dark"),
  v.literal("system"),
);

const landingValidator = v.union(v.literal("inbox"), v.literal("today"));

/** Current user's preferences, with defaults when no row exists yet. */
export const get = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return null;
    }
    const stored = await getOwnedUserPreferences(ctx, userId);
    return resolvePreferences(stored);
  },
});

/** Patch one or more preference fields for the signed-in user. */
export const update = mutation({
  args: {
    theme: v.optional(themeValidator),
    weekStartDay: v.optional(v.number()),
    timeZone: v.optional(v.string()),
    defaultLandingPage: v.optional(landingValidator),
    autoSuggestOnNewTasks: v.optional(v.boolean()),
    duplicateDetection: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new Error("You need to be signed in");
    }

    const existing = await getOwnedUserPreferences(ctx, userId);
    const current = resolvePreferences(existing);
    const next = applyPreferencesPatch(current, args);

    if (existing) {
      await ctx.db.patch(existing._id, {
        theme: next.theme,
        weekStartDay: next.weekStartDay,
        timeZone: next.timeZone,
        defaultLandingPage: next.defaultLandingPage,
        autoSuggestOnNewTasks: next.autoSuggestOnNewTasks,
        duplicateDetection: next.duplicateDetection,
      });
      return next;
    }

    await ctx.db.insert("userPreferences", {
      userId,
      theme: next.theme,
      weekStartDay: next.weekStartDay,
      timeZone: next.timeZone,
      defaultLandingPage: next.defaultLandingPage,
      autoSuggestOnNewTasks: next.autoSuggestOnNewTasks,
      duplicateDetection: next.duplicateDetection,
    });
    return next;
  },
});

/**
 * Export the signed-in user's tasks, projects, labels, and preferences as
 * JSON-serializable data (embeddings omitted).
 */
export const exportData = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return null;
    }

    const storedPrefs = await getOwnedUserPreferences(ctx, userId);
    const preferences = resolvePreferences(storedPrefs);

    const [userProjects, systemProjects, userLabels, systemLabels, todos, subTodos] =
      await Promise.all([
        ctx.db
          .query("projects")
          .filter((q) => q.eq(q.field("userId"), userId))
          .collect(),
        ctx.db
          .query("projects")
          .filter((q) => q.eq(q.field("type"), "system"))
          .collect(),
        ctx.db
          .query("labels")
          .filter((q) => q.eq(q.field("userId"), userId))
          .collect(),
        ctx.db
          .query("labels")
          .filter((q) => q.eq(q.field("type"), "system"))
          .collect(),
        ctx.db
          .query("todos")
          .filter((q) => q.eq(q.field("userId"), userId))
          .collect(),
        ctx.db
          .query("subTodos")
          .filter((q) => q.eq(q.field("userId"), userId))
          .collect(),
      ]);

    return buildUserDataExport({
      userId,
      preferences,
      projects: [...systemProjects, ...userProjects],
      labels: [...systemLabels, ...userLabels],
      todos,
      subTodos,
    });
  },
});
