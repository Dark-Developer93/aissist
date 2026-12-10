import { describe, expect, it } from "vitest";

import {
  dayBounds,
  groupUpcomingByLocalDate,
  isDueToday,
  isOverdue,
  isUpcoming,
  isoDateToDueDate,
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
