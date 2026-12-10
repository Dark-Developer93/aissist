import { describe, expect, it } from "vitest";

import { hasNoDueDate, isHighPriority } from "./todoFilters";

describe("todoFilters", () => {
  it("treats high and highest as high priority", () => {
    expect(isHighPriority(1)).toBe(false);
    expect(isHighPriority(2)).toBe(false);
    expect(isHighPriority(3)).toBe(true);
    expect(isHighPriority(4)).toBe(true);
  });

  it("only treats missing or non-finite due dates as undated", () => {
    expect(hasNoDueDate(null)).toBe(true);
    expect(hasNoDueDate(undefined)).toBe(true);
    expect(hasNoDueDate(Number.NaN)).toBe(true);
    expect(hasNoDueDate(0)).toBe(false);
    expect(hasNoDueDate(Date.UTC(2026, 11, 14))).toBe(false);
  });
});
