import { describe, expect, it } from "vitest";

import {
  SEED_MODEL_PRICES,
  computeCostMicroUsd,
  creditsForCost,
  findModelPrice,
} from "./pricing";

describe("findModelPrice", () => {
  it("picks the 2026 gemini-3.8-flash window before 2027", () => {
    const row = findModelPrice(
      SEED_MODEL_PRICES,
      "gemini-3.8-flash",
      new Date("2026-06-15T00:00:00.000Z"),
    );
    expect(row?.inputUsdPer1m).toBe(0.75);
    expect(row?.outputUsdPer1m).toBe(3.75);
    expect(row?.cachedInputUsdPer1m).toBeNull();
  });

  it("picks the 2027 reprice on and after Jan 1 2027", () => {
    const row = findModelPrice(
      SEED_MODEL_PRICES,
      "gemini-3.8-flash",
      new Date("2027-01-01T00:00:00.000Z"),
    );
    expect(row?.inputUsdPer1m).toBe(1.5);
    expect(row?.cachedInputUsdPer1m).toBe(0.15);
    expect(row?.outputUsdPer1m).toBe(7.5);
  });

  it("returns undefined for unknown models", () => {
    expect(
      findModelPrice(
        SEED_MODEL_PRICES,
        "no-such-model",
        new Date("2026-01-01T00:00:00.000Z"),
      ),
    ).toBeUndefined();
  });
});

describe("computeCostMicroUsd", () => {
  it("prices generation tokens at USD-per-1M (= micro-USD)", () => {
    // 1M input @ $0.75 + 1M output @ $3.75 = $4.50 = 4_500_000 micro-USD
    const cost = computeCostMicroUsd(
      {
        model: "gemini-3.8-flash",
        operation: "generate",
        inputTokens: 1_000_000,
        outputTokens: 1_000_000,
      },
      SEED_MODEL_PRICES,
      new Date("2026-06-01T00:00:00.000Z"),
    );
    expect(cost).toBe(4_500_000);
  });

  it("applies cached-input rate when present (2027 prices)", () => {
    // 500k non-cached @ $1.50 + 500k cached @ $0.15 + 100k out @ $7.50
    // = 750_000 + 75_000 + 750_000 = 1_575_000
    const cost = computeCostMicroUsd(
      {
        model: "gemini-3.8-flash",
        operation: "generate",
        inputTokens: 1_000_000,
        cachedInputTokens: 500_000,
        outputTokens: 100_000,
      },
      SEED_MODEL_PRICES,
      new Date("2027-02-01T00:00:00.000Z"),
    );
    expect(cost).toBe(1_575_000);
  });

  it("prices embeddings on input only", () => {
    // 10_000 tokens @ $0.15 / 1M = 1_500 micro-USD
    const cost = computeCostMicroUsd(
      {
        model: "gemini-embedding-001",
        operation: "embed",
        inputTokens: 10_000,
      },
      SEED_MODEL_PRICES,
      new Date("2026-06-01T00:00:00.000Z"),
    );
    expect(cost).toBe(1_500);
  });
});

describe("creditsForCost", () => {
  it("rounds generation up with a 1-credit minimum", () => {
    expect(creditsForCost(1, "generate")).toBe(1);
    expect(creditsForCost(1000, "generate")).toBe(1);
    expect(creditsForCost(1001, "generate")).toBe(2);
    expect(creditsForCost(undefined, "generate")).toBe(1);
  });

  it("allows fractional/zero credits for embeddings", () => {
    expect(creditsForCost(0, "embed")).toBe(0);
    expect(creditsForCost(499, "embed")).toBe(0);
    expect(creditsForCost(500, "embed")).toBe(1);
    expect(creditsForCost(undefined, "embed")).toBe(0);
  });
});
