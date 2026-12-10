// Pure helpers for the weekly review summary.

import { dayBounds, dueDateToIsoDate } from "../dates";

export interface ReviewTask {
  id: string;
  title: string;
  dueDate: number;
  priority: number;
  isCompleted: boolean;
  /** When the todo row was created (Convex _creationTime). */
  createdAt: number;
  projectName?: string;
}

export interface WeeklyBuckets {
  weekStart: number;
  weekEnd: number;
  completed: ReviewTask[];
  slipped: ReviewTask[];
  stillOpen: ReviewTask[];
  createdThisWeek: ReviewTask[];
}

export interface WeeklyStats {
  completedCount: number;
  slippedCount: number;
  openCount: number;
  createdCount: number;
  completionRate: number | null;
  topCompleted: string[];
  topSlipped: string[];
}

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

/** Inclusive start / exclusive end of the last 7 local days ending today. */
export function weekWindow(
  nowMs: number,
  tzOffsetMinutes: number,
): { start: number; end: number } {
  const { start: todayStart, end: todayEnd } = dayBounds(
    nowMs,
    tzOffsetMinutes,
  );
  return { start: todayStart - 6 * DAY_MS, end: todayEnd };
}

export function bucketWeeklyTasks(
  tasks: ReviewTask[],
  nowMs: number,
  tzOffsetMinutes: number,
): WeeklyBuckets {
  const { start, end } = weekWindow(nowMs, tzOffsetMinutes);
  const completed = tasks.filter(
    (task) =>
      task.isCompleted &&
      task.dueDate >= start &&
      task.dueDate < end,
  );
  // Slipped: still open and due before today (missed during/before the week).
  const { start: todayStart } = dayBounds(nowMs, tzOffsetMinutes);
  const slipped = tasks.filter(
    (task) => !task.isCompleted && task.dueDate < todayStart,
  );
  const stillOpen = tasks.filter((task) => !task.isCompleted);
  const createdThisWeek = tasks.filter(
    (task) => task.createdAt >= start && task.createdAt < end,
  );

  return {
    weekStart: start,
    weekEnd: end,
    completed: completed.sort((a, b) => b.priority - a.priority),
    slipped: slipped.sort((a, b) => a.dueDate - b.dueDate),
    stillOpen,
    createdThisWeek,
  };
}

export function summarizeWeek(buckets: WeeklyBuckets): WeeklyStats {
  const completedCount = buckets.completed.length;
  const slippedCount = buckets.slipped.length;
  const createdCount = buckets.createdThisWeek.length;
  const denominator = completedCount + slippedCount;
  return {
    completedCount,
    slippedCount,
    openCount: buckets.stillOpen.length,
    createdCount,
    completionRate:
      denominator === 0 ? null : completedCount / denominator,
    topCompleted: buckets.completed.slice(0, 5).map((t) => t.title),
    topSlipped: buckets.slipped.slice(0, 5).map((t) => t.title),
  };
}

export function weekRangeLabel(
  buckets: WeeklyBuckets,
  tzOffsetMinutes: number,
): string {
  const from = dueDateToIsoDate(buckets.weekStart, tzOffsetMinutes);
  const to = dueDateToIsoDate(buckets.weekEnd - 1, tzOffsetMinutes);
  return `${from} → ${to}`;
}

export { WEEK_MS };
