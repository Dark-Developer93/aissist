export const formatDate = (
  date: string | number | Date,
  format?: "full" | "weekday",
) => {
  const options: Intl.DateTimeFormatOptions =
    format === "weekday"
      ? { weekday: "long" }
      : { year: "numeric", month: "long", day: "numeric" };
  return new Date(date).toLocaleDateString("en-US", options);
};

export const getStartOfDay = (date: Date = new Date()): number => {
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  return start.valueOf();
};

export const getEndOfDay = (date: Date = new Date()): number => {
  const end = new Date(date);
  end.setHours(23, 59, 59, 999);
  return end.valueOf();
};

/** True when `ms` is not local midnight (has a meaningful clock time). */
export function hasLocalTime(ms: number): boolean {
  const date = new Date(ms);
  return (
    date.getHours() !== 0 ||
    date.getMinutes() !== 0 ||
    date.getSeconds() !== 0 ||
    date.getMilliseconds() !== 0
  );
}

function startOfLocalDay(date: Date): number {
  return getStartOfDay(date);
}

function relativeDayLabel(ms: number, now: Date): string | null {
  const dueDay = startOfLocalDay(new Date(ms));
  const today = startOfLocalDay(now);
  const dayMs = 24 * 60 * 60 * 1000;
  if (dueDay === today) return "Today";
  if (dueDay === today + dayMs) return "Tomorrow";
  if (dueDay === today - dayMs) return "Yesterday";
  return null;
}

/**
 * Date-only tasks keep the existing `formatDate` look. Timed tasks show a
 * local clock, e.g. "Tomorrow, 3:00 PM" or "December 15, 2026, 3:00 PM".
 */
export function formatDueDateTime(
  date: string | number | Date,
  now: Date = new Date(),
): string {
  const ms = new Date(date).valueOf();
  if (!hasLocalTime(ms)) {
    return formatDate(ms);
  }
  const time = new Date(ms).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
  const relative = relativeDayLabel(ms, now);
  if (relative) {
    return `${relative}, ${time}`;
  }
  return `${formatDate(ms)}, ${time}`;
}

/** `HH:mm` for `<input type="time">`, in the user's local timezone. */
export function toTimeInputValue(ms: number): string {
  const date = new Date(ms);
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

/** Merge a local calendar day with an optional `HH:mm` clock. */
export function combineLocalDateAndTime(
  dayMs: number,
  timeHHmm: string | null,
): number {
  const day = new Date(dayMs);
  const next = new Date(day);
  next.setHours(0, 0, 0, 0);
  if (!timeHHmm) {
    return next.valueOf();
  }
  const match = /^(\d{1,2}):(\d{2})$/.exec(timeHHmm.trim());
  if (!match) {
    return next.valueOf();
  }
  next.setHours(Number(match[1]), Number(match[2]), 0, 0);
  return next.valueOf();
}
