import { and, eq } from "drizzle-orm";

import { todos } from "@/db/schema";
import { assertAiCallAllowed } from "@/lib/data/aiCalls";
import { workspaceTodoFilter } from "@/lib/data/access";
import {
  withAuthedWorkspace,
  jsonOk,
  jsonError,
  readJsonBody,
} from "@/lib/data/http";
import { applyPlanOrder } from "@/lib/data/todos";
import { trackedGenerateText } from "@/lib/ai/tracking";
import {
  applyModelOrder,
  buildDayPlan,
  type DayPlan,
} from "@/convex/lib/smart/planDay";
import { z } from "zod";
import { isValidTzOffset } from "@/convex/lib/dates";

export const runtime = "nodejs";

const modelOrderSchema = z.object({
  order: z.array(z.string()).max(20),
  note: z.string().max(500).optional(),
});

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

export async function POST(request: Request) {
  return withAuthedWorkspace(request, async (db, access) => {
    const body = await readJsonBody<{
      tzOffsetMinutes?: number;
      limit?: number;
      useAi?: boolean;
    }>(request);

    if (
      body.tzOffsetMinutes === undefined ||
      !isValidTzOffset(body.tzOffsetMinutes)
    ) {
      return jsonError("Invalid timezone offset", 400);
    }

    const openRows = await db
      .select()
      .from(todos)
      .where(and(workspaceTodoFilter(access), eq(todos.isCompleted, false)));

    const open = openRows.map((row) => ({
      id: row.id,
      title: row.taskName,
      dueDate: row.dueDate.getTime(),
      priority: row.priority,
      isCompleted: row.isCompleted,
      projectId: row.projectId,
      labelId: row.labelId,
    }));

    const nowMs = Date.now();
    let plan: DayPlan = buildDayPlan(
      open.map((task) => ({
        id: task.id,
        title: task.title,
        dueDate: task.dueDate,
        priority: task.priority,
        isCompleted: task.isCompleted,
      })),
      nowMs,
      body.tzOffsetMinutes,
      body.limit ?? 8,
    );

    let aiNote: string | null = null;
    if (body.useAi !== false && plan.items.length > 1) {
      try {
        // Rate limit + monthly quota, same best-effort fallback as a
        // Gemini outage: the deterministic plan still returns, just
        // without the AI-written note.
        await assertAiCallAllowed(db, access.userId, { orgId: access.orgId });
        const { text } = await trackedGenerateText(
          db,
          { userId: access.userId, feature: "plan_day", orgId: access.orgId },
          {
            contents: `Order these tasks for today as JSON {"order":["id"...],"note":"..."}.\n${JSON.stringify(
              plan.items.map((i) => ({ id: i.id, title: i.title })),
            )}`,
          },
        );
        const parsed = modelOrderSchema.parse(extractJson(text));
        plan = applyModelOrder(plan, parsed.order);
        aiNote = parsed.note ?? null;
      } catch (error) {
        console.error("plan-day AI refine failed", error);
      }
    }

    return jsonOk({
      ...plan,
      aiNote,
      nowMs,
      tzOffsetMinutes: body.tzOffsetMinutes,
    });
  });
}

export async function PATCH(request: Request) {
  return withAuthedWorkspace(request, async (db, access) => {
    const body = await readJsonBody<{ orderedIds?: string[] }>(request);
    if (!Array.isArray(body.orderedIds)) {
      return jsonError("orderedIds required", 400);
    }
    await applyPlanOrder(db, access, body.orderedIds);
    return jsonOk({ ok: true as const });
  });
}
