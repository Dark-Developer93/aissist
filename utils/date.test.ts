import { describe, expect, it } from "vitest";

import {
  combineLocalDateAndTime,
  formatDate,
  formatDueDateTime,
  hasLocalTime,
  toTimeInputValue,
} from "./date";

describe("formatDueDateTime", () => {
  it("keeps date-only formatting for local midnight", () => {
    const midnight = new Date(2026, 11, 10, 0, 0, 0, 0).valueOf();
    expect(hasLocalTime(midnight)).toBe(false);
    expect(formatDueDateTime(midnight)).toBe(formatDate(midnight));
  });

  it("shows Today/Tomorrow with local time", () => {
    const now = new Date(2026, 11, 10, 9, 0, 0, 0);
    const today3pm = new Date(2026, 11, 10, 15, 0, 0, 0).valueOf();
    const tomorrow3pm = new Date(2026, 11, 11, 15, 0, 0, 0).valueOf();
    expect(formatDueDateTime(today3pm, now)).toBe("Today, 3:00 PM");
    expect(formatDueDateTime(tomorrow3pm, now)).toBe("Tomorrow, 3:00 PM");
  });

  it("combines and clears local time", () => {
    const day = new Date(2026, 11, 10, 15, 30, 0, 0).valueOf();
    expect(toTimeInputValue(day)).toBe("15:30");
    const cleared = combineLocalDateAndTime(day, null);
    expect(hasLocalTime(cleared)).toBe(false);
    const set = combineLocalDateAndTime(cleared, "09:05");
    expect(toTimeInputValue(set)).toBe("09:05");
  });
});
