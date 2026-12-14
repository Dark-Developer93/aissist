import { describe, expect, it } from "vitest";

import {
  PLAN_MONTHLY_CREDITS,
  QuotaExceededError,
  creditsLimitForPlan,
  formatResetDate,
  monthKey,
  nextMonthStart,
} from "./quota";

describe("plan credits", () => {
  it("uses the documented per-plan monthly limits", () => {
    // Free lowered to 200 so monthly credits stay under the free-tier
    // daily-cap envelope (PLACEHOLDER flash 12/day × 30 = 360).
    expect(PLAN_MONTHLY_CREDITS.free).toBe(200);
    expect(PLAN_MONTHLY_CREDITS.pro).toBe(2500);
    expect(PLAN_MONTHLY_CREDITS.team).toBe(2500);
    expect(PLAN_MONTHLY_CREDITS.business).toBe(5000);
  });

  it("multiplies per-seat plans by seat count", () => {
    expect(creditsLimitForPlan("free")).toBe(200);
    expect(creditsLimitForPlan("team", 3)).toBe(7500);
    expect(creditsLimitForPlan("business", 2)).toBe(10_000);
    expect(creditsLimitForPlan("pro", 0)).toBe(2500);
  });
});

describe("month helpers", () => {
  it("formats UTC month keys as YYYY-MM", () => {
    expect(monthKey(new Date("2026-12-14T23:59:59.000Z"))).toBe("2026-12");
    expect(monthKey(new Date("2027-01-01T00:00:00.000Z"))).toBe("2027-01");
  });

  it("computes the next UTC month start as the reset date", () => {
    const resets = nextMonthStart(new Date("2026-12-14T12:00:00.000Z"));
    expect(resets.toISOString()).toBe("2027-01-01T00:00:00.000Z");
    expect(formatResetDate(resets)).toContain("2027");
  });
});

describe("QuotaExceededError", () => {
  it("builds a friendly message with the reset date", () => {
    const error = new QuotaExceededError({
      plan: "free",
      month: "2026-12",
      creditsUsed: 200,
      creditsLimit: 200,
      remaining: 0,
      resetsAt: new Date("2027-01-01T00:00:00.000Z"),
    });
    expect(error.name).toBe("QuotaExceededError");
    expect(error.message).toMatch(/200 AI credits/);
    expect(error.message).toMatch(/January/);
    expect(error.creditsLimit).toBe(200);
  });
});
