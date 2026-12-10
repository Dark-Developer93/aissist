import { describe, expect, it } from "vitest";

import { computeAiCallStats, percentile } from "./aiStats";

describe("percentile", () => {
  it("uses nearest rank", () => {
    const values = [100, 200, 300, 400, 500, 600, 700, 800, 900, 1000];
    expect(percentile(values, 50)).toBe(500);
    expect(percentile(values, 95)).toBe(1000);
    expect(percentile([42], 95)).toBe(42);
    expect(percentile([], 50)).toBeNull();
  });
});

describe("computeAiCallStats", () => {
  it("summarizes rates and tokens", () => {
    const stats = computeAiCallStats([
      {
        latencyMs: 400,
        status: "success",
        fallbackUsed: false,
        attempts: 1,
        inputTokens: 10,
        outputTokens: 5,
      },
      { latencyMs: 900, status: "success", fallbackUsed: true, attempts: 4 },
      {
        latencyMs: 1200,
        status: "rate_limited",
        fallbackUsed: true,
        attempts: 6,
      },
      { latencyMs: 300, status: "error", fallbackUsed: false, attempts: 1 },
    ]);
    expect(stats).toEqual({
      count: 4,
      p50LatencyMs: 400,
      p95LatencyMs: 1200,
      fallbackRate: 0.5,
      retryRate: 0.5,
      errorRate: 0.5,
      rateLimitedCount: 1,
      totalTokens: 15,
    });
  });

  it("handles no data", () => {
    expect(computeAiCallStats([])).toMatchObject({
      count: 0,
      p50LatencyMs: null,
      errorRate: 0,
    });
  });
});
