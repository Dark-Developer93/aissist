// Date helpers for AI features. Due dates are stored like the rest of the
// app stores them: the epoch ms of local midnight in the user's timezone.
// `tzOffsetMinutes` follows `Date.prototype.getTimezoneOffset` (UTC minus
// local time, so Cairo at UTC+2 is -120).

const DAY_MS = 24 * 60 * 60 * 1000;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export const MIN_DUE_YEAR = 2000;
export const MAX_DUE_YEAR = 2100;

export function isValidTzOffset(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= -14 * 60 &&
    value <= 14 * 60
  );
}

/** "2026-12-14" -> epoch ms of that local midnight, or null if invalid. */
export function isoDateToDueDate(
  iso: string,
  tzOffsetMinutes: number,
): number | null {
  const match = ISO_DATE.exec(iso.trim());
  if (!match) {
    return null;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < MIN_DUE_YEAR || year > MAX_DUE_YEAR) {
    return null;
  }
  const utc = Date.UTC(year, month - 1, day);
  const check = new Date(utc);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null; // e.g. 2026-02-30
  }
  return utc + tzOffsetMinutes * 60_000;
}

function shifted(ms: number, tzOffsetMinutes: number): Date {
  return new Date(ms - tzOffsetMinutes * 60_000);
}

/** Epoch ms -> "YYYY-MM-DD" in the user's timezone. */
export function dueDateToIsoDate(ms: number, tzOffsetMinutes: number): string {
  return shifted(ms, tzOffsetMinutes).toISOString().slice(0, 10);
}

/** Start (inclusive) and end (exclusive) of the user's current day. */
export function dayBounds(
  nowMs: number,
  tzOffsetMinutes: number,
): { start: number; end: number } {
  const start = isoDateToDueDate(
    dueDateToIsoDate(nowMs, tzOffsetMinutes),
    tzOffsetMinutes,
  );
  const safeStart = start ?? nowMs;
  return { start: safeStart, end: safeStart + DAY_MS };
}

/** True when `dueDate` falls on the user's local calendar day containing `nowMs`. */
export function isDueToday(
  dueDate: number,
  nowMs: number,
  tzOffsetMinutes: number,
): boolean {
  const { start, end } = dayBounds(nowMs, tzOffsetMinutes);
  return dueDate >= start && dueDate < end;
}

/** True when `dueDate` is before the start of the user's local day. */
export function isOverdue(
  dueDate: number,
  nowMs: number,
  tzOffsetMinutes: number,
): boolean {
  const { start } = dayBounds(nowMs, tzOffsetMinutes);
  return dueDate < start;
}

/** True when `dueDate` is on a local day after today (Upcoming, not Today). */
export function isUpcoming(
  dueDate: number,
  nowMs: number,
  tzOffsetMinutes: number,
): boolean {
  const { end } = dayBounds(nowMs, tzOffsetMinutes);
  return dueDate >= end;
}

/**
 * Group todos by local due date (`YYYY-MM-DD` in the user's timezone).
 * Only includes tasks due after the end of the user's local today.
 */
export function groupUpcomingByLocalDate<T extends { dueDate: number }>(
  todos: T[],
  nowMs: number,
  tzOffsetMinutes: number,
): Record<string, T[]> {
  const grouped: Record<string, T[]> = {};
  for (const todo of todos) {
    if (!isUpcoming(todo.dueDate, nowMs, tzOffsetMinutes)) {
      continue;
    }
    const key = dueDateToIsoDate(todo.dueDate, tzOffsetMinutes);
    grouped[key] = (grouped[key] || []).concat(todo);
  }
  return grouped;
}

/** Human date for previews, e.g. "Mon, Dec 14, 2026". */
export function formatDueDate(ms: number, tzOffsetMinutes: number): string {
  return shifted(ms, tzOffsetMinutes).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

export function isSaneDueDate(ms: number): boolean {
  if (!Number.isFinite(ms)) {
    return false;
  }
  const year = new Date(ms).getUTCFullYear();
  return year >= MIN_DUE_YEAR - 1 && year <= MAX_DUE_YEAR;
}
