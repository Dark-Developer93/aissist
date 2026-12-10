import { v } from "convex/values";

import { internal } from "../_generated/api";
import { action } from "../_generated/server";
import { checkRateLimit, trackedGenerateText } from "../lib/aiTracking";
import { isValidTzOffset } from "../lib/dates";
import { getAuthUserId } from "../lib/ownership";
import {
  bucketWeeklyTasks,
  summarizeWeek,
  weekRangeLabel,
  type ReviewTask,
  type WeeklyStats,
} from "../lib/smart/weeklyReview";

export type WeeklyReviewResult = {
  range: string;
  stats: WeeklyStats;
  completed: { id: string; title: string; projectName?: string }[];
  slipped: {
    id: string;
    title: string;
    dueDate: number;
    projectName?: string;
  }[];
  narrative: string;
  suggestions: string[];
};

/**
 * Builds a weekly review: what got done, what slipped, and Gemini
 * suggestions for next week. Stats are computed locally; narrative is AI.
 */
export const generate = action({
  args: {
    tzOffsetMinutes: v.number(),
  },
  handler: async (ctx, { tzOffsetMinutes }): Promise<WeeklyReviewResult> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new Error("You need to be signed in");
    }
    if (!isValidTzOffset(tzOffsetMinutes)) {
      throw new Error("Invalid timezone offset");
    }

    const todos: ReviewTask[] = await ctx.runQuery(
      internal.smart.data.listAllTodosForReview,
      { userId },
    );
    const nowMs = Date.now();
    const buckets = bucketWeeklyTasks(todos, nowMs, tzOffsetMinutes);
    const stats = summarizeWeek(buckets);
    const range = weekRangeLabel(buckets, tzOffsetMinutes);

    let narrative: string | null = null;
    let suggestions: string[] = [];

    const limited = await checkRateLimit(ctx, userId);
    if (limited) {
      narrative = `AI narrative skipped — try again in about ${limited.retryAfterSeconds}s. Local stats still apply.`;
    } else {
      try {
        const prompt = [
          "You are a concise productivity coach.",
          `Week: ${range}.`,
          `Completed (${stats.completedCount}): ${JSON.stringify(stats.topCompleted)}`,
          `Slipped / overdue (${stats.slippedCount}): ${JSON.stringify(stats.topSlipped)}`,
          `Still open: ${stats.openCount}. Created this week: ${stats.createdCount}.`,
          "Reply with JSON only:",
          '{ "summary": "2-3 sentences", "suggestions": ["next week idea", ...] }',
          "Max 4 suggestions. Be specific and kind. No markdown.",
        ].join("\n");

        const { text } = await trackedGenerateText(
          ctx,
          { userId, feature: "weekly_review" },
          { contents: [prompt] },
        );
        const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
        const raw = fenced?.[1] ?? text;
        const start = raw.indexOf("{");
        const end = raw.lastIndexOf("}");
        if (start !== -1 && end > start) {
          const parsed = JSON.parse(raw.slice(start, end + 1)) as {
            summary?: string;
            suggestions?: unknown;
          };
          if (typeof parsed.summary === "string") {
            narrative = parsed.summary.trim().slice(0, 800);
          }
          if (Array.isArray(parsed.suggestions)) {
            suggestions = parsed.suggestions
              .filter((s): s is string => typeof s === "string")
              .map((s) => s.trim())
              .filter(Boolean)
              .slice(0, 4);
          }
        }
      } catch (error) {
        console.warn(
          "Weekly review AI narrative skipped",
          error instanceof Error ? error.message : error,
        );
      }
    }

    if (!narrative) {
      narrative =
        stats.completedCount === 0 && stats.slippedCount === 0
          ? "Quiet week — not much due. A good moment to pick a few meaningful tasks for next week."
          : `You finished ${stats.completedCount} task${stats.completedCount === 1 ? "" : "s"} and have ${stats.slippedCount} still overdue.`;
    }
    if (suggestions.length === 0) {
      if (stats.slippedCount > 0) {
        suggestions.push(
          "Reschedule or break down the overdue items before adding new work.",
        );
      }
      suggestions.push(
        "Block one focus session early next week for your highest-priority open task.",
      );
    }

    return {
      range,
      stats,
      completed: buckets.completed.slice(0, 10).map((t) => ({
        id: t.id,
        title: t.title,
        projectName: t.projectName,
      })),
      slipped: buckets.slipped.slice(0, 10).map((t) => ({
        id: t.id,
        title: t.title,
        dueDate: t.dueDate,
        projectName: t.projectName,
      })),
      narrative,
      suggestions,
    };
  },
});
