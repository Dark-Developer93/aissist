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

/**
 * Legacy Today window when `tzOffsetMinutes` is omitted: UTC calendar day with
 * an inclusive end at 23:59:59.999 (matches the old getStartOfDay/getEndOfDay
 * behaviour on a UTC Convex host).
 */
export function utcDayBoundsInclusive(nowMs: number): {
  start: number;
  endInclusive: number;
} {
  const date = new Date(nowMs);
  const start = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
  );
  return { start, endInclusive: start + DAY_MS - 1 };
}

/**
 * Resolve Today/overdue bounds for queries that accept optional tz.
 * Missing offset keeps the legacy UTC inclusive-end window; a provided
 * offset must pass `isValidTzOffset` and uses exclusive `dayBounds` end.
 */
export function resolveTodayBounds(
  nowMs: number,
  tzOffsetMinutes: number | undefined,
): { start: number; end: number; inclusiveEnd: boolean } {
  if (tzOffsetMinutes === undefined) {
    const { start, endInclusive } = utcDayBoundsInclusive(nowMs);
    return { start, end: endInclusive, inclusiveEnd: true };
  }
  if (!isValidTzOffset(tzOffsetMinutes)) {
    throw new Error("Invalid timezone offset");
  }
  const { start, end } = dayBounds(nowMs, tzOffsetMinutes);
  return { start, end, inclusiveEnd: false };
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

/**
 * Today membership with optional tz: missing offset uses the legacy UTC
 * inclusive-end window (old clients / shared Convex deploy).
 */
export function isDueTodayOptional(
  dueDate: number,
  nowMs: number,
  tzOffsetMinutes?: number,
): boolean {
  const { start, end, inclusiveEnd } = resolveTodayBounds(
    nowMs,
    tzOffsetMinutes,
  );
  return inclusiveEnd
    ? dueDate >= start && dueDate <= end
    : dueDate >= start && dueDate < end;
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

/** Overdue check with optional tz (legacy UTC midnight when omitted). */
export function isOverdueOptional(
  dueDate: number,
  nowMs: number,
  tzOffsetMinutes?: number,
): boolean {
  const { start } = resolveTodayBounds(nowMs, tzOffsetMinutes);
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

const UTC_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
const UTC_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/** `Date#toDateString()` as produced on a UTC host (legacy Upcoming keys). */
export function utcToDateString(ms: number): string {
  const date = new Date(ms);
  const day = String(date.getUTCDate()).padStart(2, " ");
  return `${UTC_WEEKDAYS[date.getUTCDay()]} ${UTC_MONTHS[date.getUTCMonth()]} ${day} ${date.getUTCFullYear()}`;
}

/**
 * Legacy Upcoming grouping when tz is omitted: `dueDate > nowMs`, keyed by
 * UTC `toDateString`-shaped labels (Convex hosts run in UTC).
 */
export function groupUpcomingLegacyUtc<T extends { dueDate: number }>(
  todos: T[],
  nowMs: number,
): Record<string, T[]> {
  const grouped: Record<string, T[]> = {};
  for (const todo of todos) {
    if (todo.dueDate <= nowMs) {
      continue;
    }
    const key = utcToDateString(todo.dueDate);
    grouped[key] = (grouped[key] || []).concat(todo);
  }
  return grouped;
}

/**
 * Upcoming grouping for optional tz: local-date buckets when provided,
 * legacy UTC `dueDate > now` + toDateString-style keys when omitted.
 */
export function groupUpcomingTodos<T extends { dueDate: number }>(
  todos: T[],
  nowMs: number,
  tzOffsetMinutes: number | undefined,
): Record<string, T[]> {
  if (tzOffsetMinutes === undefined) {
    return groupUpcomingLegacyUtc(todos, nowMs);
  }
  if (!isValidTzOffset(tzOffsetMinutes)) {
    throw new Error("Invalid timezone offset");
  }
  return groupUpcomingByLocalDate(todos, nowMs, tzOffsetMinutes);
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
