import { describe, expect, it } from "vitest";

import {
  dayBounds,
  dueDateToIsoDate,
  isoDateToDueDate,
  isValidTzOffset,
} from "./dates";

describe("dates", () => {
  it("stores due dates as local midnight, like the add-task form", () => {
    expect(isoDateToDueDate("2026-12-14", -120)).toBe(
      Date.UTC(2026, 11, 13, 22),
    );
    expect(isoDateToDueDate("2026-12-14", 300)).toBe(Date.UTC(2026, 11, 14, 5));
  });

  it("round-trips across timezones", () => {
    for (const tz of [-840, -330, -120, 0, 240, 600]) {
      const ms = isoDateToDueDate("2027-03-01", tz)!;
      expect(dueDateToIsoDate(ms, tz)).toBe("2027-03-01");
    }
  });

  it("rejects impossible or out-of-range dates", () => {
    expect(isoDateToDueDate("2026-02-30", 0)).toBeNull();
    expect(isoDateToDueDate("1999-12-31", 0)).toBeNull();
    expect(isoDateToDueDate("tomorrow", 0)).toBeNull();
  });

  it("computes the user's day, not the server's", () => {
    // 23:30 UTC on Dec 13 is already Dec 14 in Cairo.
    const now = Date.UTC(2026, 11, 13, 23, 30);
    const { start, end } = dayBounds(now, -120);
    expect(dueDateToIsoDate(start, -120)).toBe("2026-12-14");
    expect(end - start).toBe(24 * 60 * 60 * 1000);
  });

  it("validates timezone offsets", () => {
    expect(isValidTzOffset(-120)).toBe(true);
    expect(isValidTzOffset(2000)).toBe(false);
    expect(isValidTzOffset(1.5)).toBe(false);
  });
});
