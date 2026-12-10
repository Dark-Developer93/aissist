// Deterministic ranking for "Plan my day". The Convex action may ask Gemini
// to refine order/notes, but this scorer always produces a sane baseline.

import { dayBounds } from "../dates";

export interface PlanCandidate {
  id: string;
  title: string;
  dueDate: number;
  priority: number;
  isCompleted: boolean;
  projectName?: string;
}

export interface PlannedItem {
  id: string;
  title: string;
  dueDate: number;
  priority: number;
  projectName?: string;
  reason: string;
  score: number;
}

export interface DayPlan {
  items: PlannedItem[];
  skippedCompleted: number;
  summary: string;
}

const PRIORITY_WEIGHT: Record<number, number> = {
  4: 40,
  3: 28,
  2: 16,
  1: 8,
};

export function scoreForPlan(
  task: PlanCandidate,
  nowMs: number,
  tzOffsetMinutes: number,
): { score: number; reason: string } {
  const { start, end } = dayBounds(nowMs, tzOffsetMinutes);
  const priorityScore = PRIORITY_WEIGHT[task.priority] ?? 16;
  let dueScore = 0;
  let reason = "Open task";

  if (task.dueDate < start) {
    const daysOverdue = Math.max(
      1,
      Math.ceil((start - task.dueDate) / (24 * 60 * 60 * 1000)),
    );
    dueScore = 50 + Math.min(30, daysOverdue * 5);
    reason =
      daysOverdue === 1
        ? "Overdue since yesterday"
        : `Overdue by ${daysOverdue} days`;
  } else if (task.dueDate >= start && task.dueDate < end) {
    dueScore = 35;
    reason = "Due today";
  } else {
    const daysUntil = Math.ceil(
      (task.dueDate - end) / (24 * 60 * 60 * 1000),
    );
    dueScore = Math.max(0, 20 - daysUntil * 3);
    reason =
      daysUntil <= 1
        ? "Due tomorrow"
        : `Upcoming in ${Math.max(1, daysUntil)} days`;
  }

  if (task.priority >= 4) {
    reason = `${reason} · highest priority`;
  } else if (task.priority >= 3) {
    reason = `${reason} · high priority`;
  }

  return { score: priorityScore + dueScore, reason };
}

/**
 * Builds an ordered plan: overdue and today first, then urgent upcoming.
 * Caps at `limit` so the day stays realistic.
 */
export function buildDayPlan(
  tasks: PlanCandidate[],
  nowMs: number,
  tzOffsetMinutes: number,
  limit = 8,
): DayPlan {
  const open = tasks.filter((task) => !task.isCompleted);
  const skippedCompleted = tasks.length - open.length;
  const ranked = open
    .map((task) => {
      const { score, reason } = scoreForPlan(task, nowMs, tzOffsetMinutes);
      return {
        id: task.id,
        title: task.title,
        dueDate: task.dueDate,
        priority: task.priority,
        projectName: task.projectName,
        reason,
        score,
      };
    })
    .sort((a, b) => b.score - a.score || a.dueDate - b.dueDate)
    .slice(0, Math.max(1, limit));

  const overdue = ranked.filter((item) =>
    item.reason.toLowerCase().includes("overdue"),
  ).length;
  const today = ranked.filter((item) => item.reason.startsWith("Due today"))
    .length;

  const parts: string[] = [];
  if (ranked.length === 0) {
    parts.push("No open tasks to plan.");
  } else {
    parts.push(
      `Focus on ${ranked.length} task${ranked.length === 1 ? "" : "s"}`,
    );
    if (overdue) parts.push(`${overdue} overdue`);
    if (today) parts.push(`${today} due today`);
  }

  return {
    items: ranked,
    skippedCompleted,
    summary: parts.join(" · "),
  };
}

/** Merge a model-provided id order onto the baseline plan. */
export function applyModelOrder(
  baseline: DayPlan,
  orderedIds: string[],
): DayPlan {
  if (orderedIds.length === 0) return baseline;
  const byId = new Map(baseline.items.map((item) => [item.id, item]));
  const seen = new Set<string>();
  const items: PlannedItem[] = [];
  for (const id of orderedIds) {
    const item = byId.get(id);
    if (item && !seen.has(id)) {
      items.push(item);
      seen.add(id);
    }
  }
  for (const item of baseline.items) {
    if (!seen.has(item.id)) items.push(item);
  }
  return { ...baseline, items };
}
