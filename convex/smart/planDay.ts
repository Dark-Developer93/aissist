import { v } from "convex/values";
import { z } from "zod";

import { internal } from "../_generated/api";
import { action, mutation } from "../_generated/server";
import { handleUserId } from "../auth";
import {
  checkRateLimit,
  trackedGenerateText,
} from "../lib/aiTracking";
import { dayBounds, isValidTzOffset } from "../lib/dates";
import { isOwnedBy } from "../lib/assistant/validation";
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
    const userId = await handleUserId(ctx);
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
      const limited = await checkRateLimit(ctx, userId);
      if (!limited) {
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
 * Accepts a day plan: sets each listed open task's due date to today
 * (local midnight) so they show up in the Today view. Ownership checked
 * per task.
 */
export const accept = mutation({
  args: {
    taskIds: v.array(v.string()),
    tzOffsetMinutes: v.number(),
  },
  handler: async (ctx, { taskIds, tzOffsetMinutes }): Promise<{ updated: number }> => {
    const userId = await handleUserId(ctx);
    if (!userId) {
      throw new Error("You need to be signed in");
    }
    if (!isValidTzOffset(tzOffsetMinutes)) {
      throw new Error("Invalid timezone offset");
    }
    const { start } = dayBounds(Date.now(), tzOffsetMinutes);
    let updated = 0;
    for (const raw of taskIds.slice(0, 20)) {
      const id = ctx.db.normalizeId("todos", raw);
      if (!id) continue;
      // eslint-disable-next-line no-await-in-loop
      const doc = await ctx.db.get(id);
      if (!doc || !isOwnedBy(doc, userId) || doc.isCompleted) continue;
      // eslint-disable-next-line no-await-in-loop
      await ctx.db.patch(id, { dueDate: start });
      updated += 1;
    }
    return { updated };
  },
});
