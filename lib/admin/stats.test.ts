/* eslint-disable import/no-extraneous-dependencies -- vitest is a test-only import */
import { describe, expect, it } from "vitest";

import { computeAdminAiCallStats, formatUsdFromMicro } from "./stats";

describe("admin AI stats", () => {
  it("computes error rate and cost totals like Convex activity stats", () => {
    const stats = computeAdminAiCallStats([
      {
        latencyMs: 100,
        status: "success",
        fallbackUsed: false,
        attempts: 1,
        inputTokens: 10,
        outputTokens: 5,
        costMicroUsd: 1000,
      },
      {
        latencyMs: 200,
        status: "error",
        fallbackUsed: true,
        attempts: 2,
        inputTokens: 20,
        outputTokens: 0,
        costMicroUsd: 500,
      },
    ]);

    expect(stats.count).toBe(2);
    expect(stats.errorRate).toBe(0.5);
    expect(stats.totalTokens).toBe(35);
    expect(stats.totalCostMicroUsd).toBe(1500);
    expect(stats.fallbackRate).toBe(0.5);
    expect(stats.retryRate).toBe(0.5);
  });

  it("formats micro-USD", () => {
    expect(formatUsdFromMicro(0)).toBe("$0.00");
    expect(formatUsdFromMicro(1_500_000)).toBe("$1.50");
  });
});
