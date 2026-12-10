import { v } from "convex/values";

import { internal } from "../_generated/api";
import { action } from "../_generated/server";
import { isValidTzOffset } from "../lib/dates";
import { getAuthUserId } from "../lib/ownership";
import {
  looksLikeQuickAdd,
  parseQuickAdd,
  type QuickAddParsed,
} from "../lib/smart/parseQuickAdd";

type Catalog = {
  projects: { id: string; name: string }[];
  labels: { id: string; name: string }[];
};

export type QuickAddParseResult = QuickAddParsed & {
  detected: boolean;
  projects: Catalog["projects"];
  labels: Catalog["labels"];
};

/**
 * Parses a natural-language quick-add string against the caller's projects
 * and labels. Pure local parsing (no Gemini call) so it stays free and fast;
 * the browser shows a preview and the existing create action writes the task.
 */
export const parse = action({
  args: {
    text: v.string(),
    tzOffsetMinutes: v.number(),
    nowMs: v.optional(v.number()),
  },
  handler: async (
    ctx,
    { text, tzOffsetMinutes, nowMs },
  ): Promise<QuickAddParseResult> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new Error("You need to be signed in");
    }
    if (!isValidTzOffset(tzOffsetMinutes)) {
      throw new Error("Invalid timezone offset");
    }
    const trimmed = text.trim().slice(0, 500);
    if (!trimmed) {
      throw new Error("Enter a task first");
    }

    const catalog: Catalog = await ctx.runQuery(
      internal.smart.data.listProjectsAndLabels,
      { userId },
    );

    const parsed = parseQuickAdd({
      text: trimmed,
      nowMs: nowMs ?? Date.now(),
      tzOffsetMinutes,
      projects: catalog.projects,
      labels: catalog.labels,
    });

    return {
      ...parsed,
      detected: looksLikeQuickAdd(trimmed),
      projects: catalog.projects,
      labels: catalog.labels,
    };
  },
});
