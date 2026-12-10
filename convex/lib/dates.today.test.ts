import { describe, expect, it } from "vitest";

import {
  dayBounds,
  groupUpcomingByLocalDate,
  groupUpcomingTodos,
  isDueToday,
  isDueTodayOptional,
  isOverdue,
  isOverdueOptional,
  isUpcoming,
  isoDateToDueDate,
  resolveTodayBounds,
  utcDayBoundsInclusive,
} from "./dates";

// getTimezoneOffset convention: UTC minus local. Cairo UTC+2 => -120.
const CAIRO = -120;
// Eastern US standard UTC-5 => 300.
const EASTERN = 300;

describe("today / overdue day bounds (Cairo UTC+2)", () => {
  // Noon UTC on Dec 10 is 14:00 in Cairo — firmly on Dec 10 local.
  const nowMs = Date.UTC(2026, 11, 10, 12, 0);

  it("keeps an accepted plan (local midnight) on Today, not overdue", () => {
    // planDay.accept sets dueDate to dayBounds.start for off-today tasks.
    const { start } = dayBounds(nowMs, CAIRO);
    expect(start).toBe(isoDateToDueDate("2026-12-10", CAIRO));
    expect(isDueToday(start, nowMs, CAIRO)).toBe(true);
    expect(isOverdue(start, nowMs, CAIRO)).toBe(false);
    expect(isUpcoming(start, nowMs, CAIRO)).toBe(false);
  });

  it("treats a task due at local 00:30 as today, not overdue", () => {
    const { start } = dayBounds(nowMs, CAIRO);
    const dueAt0030 = start + 30 * 60_000; // 00:30 Cairo = 22:30 UTC Dec 9
    expect(dueAt0030).toBe(Date.UTC(2026, 11, 9, 22, 30));
    expect(isDueToday(dueAt0030, nowMs, CAIRO)).toBe(true);
    expect(isOverdue(dueAt0030, nowMs, CAIRO)).toBe(false);
  });

  it("does not treat local midnight as overdue when UTC day already flipped", () => {
    // 23:30 UTC Dec 9 is already Dec 10 01:30 in Cairo.
    const lateUtc = Date.UTC(2026, 11, 9, 23, 30);
    const { start } = dayBounds(lateUtc, CAIRO);
    expect(isDueToday(start, lateUtc, CAIRO)).toBe(true);
    expect(isOverdue(start, lateUtc, CAIRO)).toBe(false);
  });
});

describe("today / overdue day bounds (US Eastern UTC-5)", () => {
  const nowMs = Date.UTC(2026, 11, 10, 18, 0); // 13:00 Eastern

  it("keeps an accepted plan on Today", () => {
    const { start } = dayBounds(nowMs, EASTERN);
    expect(start).toBe(isoDateToDueDate("2026-12-10", EASTERN));
    expect(isDueToday(start, nowMs, EASTERN)).toBe(true);
    expect(isOverdue(start, nowMs, EASTERN)).toBe(false);
  });

  it("treats a task due at local 00:30 as today, not overdue", () => {
    const { start } = dayBounds(nowMs, EASTERN);
    const dueAt0030 = start + 30 * 60_000; // 00:30 Eastern = 05:30 UTC
    expect(dueAt0030).toBe(Date.UTC(2026, 11, 10, 5, 30));
    expect(isDueToday(dueAt0030, nowMs, EASTERN)).toBe(true);
    expect(isOverdue(dueAt0030, nowMs, EASTERN)).toBe(false);
  });

  it("marks yesterday local midnight as overdue", () => {
    const yesterday = isoDateToDueDate("2026-12-09", EASTERN)!;
    expect(isOverdue(yesterday, nowMs, EASTERN)).toBe(true);
    expect(isDueToday(yesterday, nowMs, EASTERN)).toBe(false);
  });
});

describe("groupUpcomingByLocalDate", () => {
  const nowMs = Date.UTC(2026, 11, 10, 12, 0);

  it("groups by the user's local calendar day and skips today", () => {
    const todayStart = isoDateToDueDate("2026-12-10", CAIRO)!;
    const tomorrow = isoDateToDueDate("2026-12-11", CAIRO)!;
    const nextWeek = isoDateToDueDate("2026-12-17", CAIRO)!;
    const grouped = groupUpcomingByLocalDate(
      [
        { id: "today", dueDate: todayStart },
        { id: "tomorrow-am", dueDate: tomorrow + 30 * 60_000 },
        { id: "next", dueDate: nextWeek },
      ],
      nowMs,
      CAIRO,
    );

    expect(grouped["2026-12-10"]).toBeUndefined();
    expect(grouped["2026-12-11"]?.map((t) => t.id)).toEqual(["tomorrow-am"]);
    expect(grouped["2026-12-17"]?.map((t) => t.id)).toEqual(["next"]);
    expect(isUpcoming(tomorrow, nowMs, CAIRO)).toBe(true);
  });
});

describe("optional tzOffsetMinutes (legacy UTC fallback)", () => {
  const nowMs = Date.UTC(2026, 11, 10, 12, 0);
  // Cairo local midnight Dec 10 = 22:00 UTC Dec 9 (accepted plan dueDate).
  const cairoAccepted = isoDateToDueDate("2026-12-10", CAIRO)!;

  it("uses the old UTC inclusive day window when the arg is missing", () => {
    const { start, endInclusive } = utcDayBoundsInclusive(nowMs);
    expect(start).toBe(Date.UTC(2026, 11, 10));
    expect(endInclusive).toBe(Date.UTC(2026, 11, 10, 23, 59, 59, 999));

    const legacy = resolveTodayBounds(nowMs, undefined);
    expect(legacy).toEqual({
      start,
      end: endInclusive,
      inclusiveEnd: true,
    });

    // Old clients: Cairo accepted plan falls before UTC midnight → overdue.
    expect(isDueTodayOptional(cairoAccepted, nowMs)).toBe(false);
    expect(isOverdueOptional(cairoAccepted, nowMs)).toBe(true);

    // Same UTC-day midnight still counts as Today under the legacy window.
    expect(isDueTodayOptional(start, nowMs)).toBe(true);
    expect(isDueTodayOptional(endInclusive, nowMs)).toBe(true);
    expect(isOverdueOptional(start, nowMs)).toBe(false);
  });

  it("keeps Cairo accepted plans on Today once tzOffsetMinutes is provided", () => {
    expect(isDueTodayOptional(cairoAccepted, nowMs, CAIRO)).toBe(true);
    expect(isOverdueOptional(cairoAccepted, nowMs, CAIRO)).toBe(false);
  });

  it("rejects an invalid provided offset", () => {
    expect(() => resolveTodayBounds(nowMs, 2000)).toThrow(
      /Invalid timezone offset/,
    );
    expect(() => groupUpcomingTodos([], nowMs, 1.5)).toThrow(
      /Invalid timezone offset/,
    );
  });

  it("groups Upcoming with dueDate > now when tz is omitted", () => {
    const past = Date.UTC(2026, 11, 10, 11, 0);
    const future = Date.UTC(2026, 11, 11, 15, 0);
    const grouped = groupUpcomingTodos(
      [
        { id: "past", dueDate: past },
        { id: "future", dueDate: future },
      ],
      nowMs,
      undefined,
    );
    expect(grouped["Wed Dec 10 2026"]).toBeUndefined();
    expect(grouped["Fri Dec 11 2026"]?.map((t) => t.id)).toEqual(["future"]);
  });
});
