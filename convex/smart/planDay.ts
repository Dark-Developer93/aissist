import { v } from "convex/values";
import { z } from "zod";

import { internal } from "../_generated/api";
import { action, mutation } from "../_generated/server";
import { checkRateLimit, trackedGenerateText } from "../lib/aiTracking";
import { dayBounds, isValidTzOffset } from "../lib/dates";
import { getAuthUserId, getOwnedTodo } from "../lib/ownership";
import {
  applyModelOrder,
  buildDayPlan,
  type DayPlan,
} from "../lib/smart/planDay";

const modelOrderSchema = z.object({
  order: z.array(z.string()).max(20),
  note: z.string().max(500).optional(),
});

type OpenTodo = {
  id: string;
  title: string;
  dueDate: number;
  priority: number;
  isCompleted: boolean;
  projectId: string;
  labelId: string;
  projectName?: string;
};

export type PlanProposeResult = DayPlan & {
  aiNote: string | null;
  nowMs: number;
  tzOffsetMinutes: number;
};

function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const raw = fenced?.[1] ?? text;
  const start = raw.indexOf("{");
  const end = raw.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("No JSON object in model response");
  }
  return JSON.parse(raw.slice(start, end + 1));
}

/**
 * Proposes an ordered plan for today from the caller's open tasks. Uses a
 * deterministic ranker, then optionally asks Gemini to refine the order.
 */
export const propose = action({
  args: {
    tzOffsetMinutes: v.number(),
    limit: v.optional(v.number()),
    useAi: v.optional(v.boolean()),
  },
  handler: async (
    ctx,
    { tzOffsetMinutes, limit, useAi },
  ): Promise<PlanProposeResult> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new Error("You need to be signed in");
    }
    if (!isValidTzOffset(tzOffsetMinutes)) {
      throw new Error("Invalid timezone offset");
    }

    const open: OpenTodo[] = await ctx.runQuery(
      internal.smart.data.listOpenTodos,
      { userId },
    );
    const nowMs = Date.now();
    let plan: DayPlan = buildDayPlan(
      open.map((task: OpenTodo) => ({
        id: task.id,
        title: task.title,
        dueDate: task.dueDate,
        priority: task.priority,
        isCompleted: task.isCompleted,
        projectName: task.projectName,
      })),
      nowMs,
      tzOffsetMinutes,
      limit ?? 8,
    );

    let aiNote: string | null = null;
    const shouldUseAi = useAi !== false && plan.items.length > 1;

    if (shouldUseAi) {
      // Soft-skip Gemini when over budget; the deterministic plan still returns.
      const limited = await checkRateLimit(ctx, userId);
      if (limited) {
        aiNote = `AI refine skipped — try again in about ${limited.retryAfterSeconds}s.`;
      } else {
        try {
          const prompt = [
            "You are helping plan a focused workday.",
            "Given these open tasks (already ranked), return JSON only:",
            '{ "order": ["id", ...], "note": "one short sentence" }',
            "Keep the same ids. Prefer overdue and high priority early.",
            "Do not invent tasks.",
            JSON.stringify(
              plan.items.map((item, index) => ({
                id: item.id,
                title: item.title,
                priority: item.priority,
                reason: item.reason,
                position: index + 1,
              })),
            ),
          ].join("\n");

          const { text } = await trackedGenerateText(
            ctx,
            { userId, feature: "plan_day" },
            { contents: [prompt] },
          );
          const parsed = modelOrderSchema.parse(extractJson(text));
          plan = applyModelOrder(plan, parsed.order);
          aiNote = parsed.note?.trim() || null;
        } catch (error) {
          console.warn(
            "Plan-my-day AI refine skipped",
            error instanceof Error ? error.message : error,
          );
        }
      }
    }

    return {
      ...plan,
      aiNote,
      nowMs,
      tzOffsetMinutes,
    };
  },
});

/**
 * Accepts a day plan: writes `planOrder` in the accepted sequence (clearing
 * any previous plan), moves tasks onto today when needed, and re-checks
 * ownership per task via getOwnedTodo.
 */
export const accept = mutation({
  args: {
    taskIds: v.array(v.string()),
    tzOffsetMinutes: v.number(),
  },
  handler: async (
    ctx,
    { taskIds, tzOffsetMinutes },
  ): Promise<{ updated: number }> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new Error("You need to be signed in");
    }
    if (!isValidTzOffset(tzOffsetMinutes)) {
      throw new Error("Invalid timezone offset");
    }
    const { start, end } = dayBounds(Date.now(), tzOffsetMinutes);

    // Re-planning overwrites: clear any prior planOrder for this user.
    const previouslyPlanned = await ctx.db
      .query("todos")
      .filter((q) => q.eq(q.field("userId"), userId))
      .collect();
    for (const todo of previouslyPlanned) {
      if (todo.planOrder !== undefined) {
        // eslint-disable-next-line no-await-in-loop
        await ctx.db.patch(todo._id, { planOrder: undefined });
      }
    }

    let updated = 0;
    const ordered = taskIds.slice(0, 20);
    for (let index = 0; index < ordered.length; index += 1) {
      const id = ctx.db.normalizeId("todos", ordered[index]);
      if (!id) continue;
      // eslint-disable-next-line no-await-in-loop
      const doc = await getOwnedTodo(ctx, id, userId);
      if (!doc || doc.isCompleted) continue;
      const patch: { planOrder: number; dueDate?: number } = {
        planOrder: index,
      };
      // Keep an existing today due (including time); otherwise move to today.
      if (doc.dueDate < start || doc.dueDate >= end) {
        patch.dueDate = start;
      }
      // eslint-disable-next-line no-await-in-loop
      await ctx.db.patch(id, patch);
      updated += 1;
    }
    return { updated };
  },
});
