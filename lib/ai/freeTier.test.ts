/* eslint-disable import/no-extraneous-dependencies -- vitest is a test-only import */
import { afterEach, describe, expect, it } from "vitest";

import {
  FALLBACK_GENERATION_MODEL,
  GENERATION_MODEL,
} from "@/convex/lib/gemini";
import {
  DailyFreeLimitError,
  FreeTierBusyError,
  freeMonthlyCreditsFromDailyCaps,
  freeUserDailyShare,
  generationModelForCaller,
  getModelFreeTierLimits,
  globalRpdGuardLimit,
  globalRpmGuardLimit,
  globalTpmGuardLimit,
  isGeminiFreeTierEnabled,
  nextPacificMidnight,
  pacificDayKey,
  pacificDayStart,
  perUserDailyCap,
} from "./freeTier";

afterEach(() => {
  // Tests pass custom env objects; nothing to restore on process.env.
});

describe("free-tier config", () => {
  it("defaults GEMINI_FREE_TIER to enabled", () => {
    expect(isGeminiFreeTierEnabled({})).toBe(true);
    expect(isGeminiFreeTierEnabled({ GEMINI_FREE_TIER: "true" })).toBe(true);
    expect(isGeminiFreeTierEnabled({ GEMINI_FREE_TIER: "false" })).toBe(false);
    expect(isGeminiFreeTierEnabled({ GEMINI_FREE_TIER: "0" })).toBe(false);
  });

  it("uses AI Studio RPD/RPM/TPM defaults and env overrides", () => {
    expect(getModelFreeTierLimits(GENERATION_MODEL, {})).toEqual({
      rpd: 20,
      rpm: 5,
      tpm: 250_000,
    });
    expect(getModelFreeTierLimits(FALLBACK_GENERATION_MODEL, {})).toEqual({
      rpd: 500,
      rpm: 15,
      tpm: 250_000,
    });
    expect(
      getModelFreeTierLimits(GENERATION_MODEL, {
        GEMINI_RPD_FLASH: "40",
        GEMINI_RPM_FLASH: "10",
        GEMINI_TPM_FLASH: "100000",
      }),
    ).toEqual({ rpd: 40, rpm: 10, tpm: 100_000 });
  });

  it("computes per-user daily caps as 5% of RPD (min 1)", () => {
    expect(freeUserDailyShare({})).toBe(0.05);
    // flash: 20 * 0.05 = 1
    expect(perUserDailyCap(GENERATION_MODEL, {})).toBe(1);
    // flash-lite: 500 * 0.05 = 25
    expect(perUserDailyCap(FALLBACK_GENERATION_MODEL, {})).toBe(25);
    // embedding: 1000 * 0.05 = 50
    expect(perUserDailyCap("gemini-embedding-001", {})).toBe(50);
  });

  it("computes global RPD (90%), RPM (80%), and TPM (80%) guards", () => {
    expect(globalRpdGuardLimit(FALLBACK_GENERATION_MODEL, {})).toBe(450);
    expect(globalRpmGuardLimit(FALLBACK_GENERATION_MODEL, {})).toBe(12);
    expect(globalTpmGuardLimit(FALLBACK_GENERATION_MODEL, {})).toBe(200_000);
    expect(globalRpdGuardLimit(GENERATION_MODEL, {})).toBe(18);
    expect(globalRpmGuardLimit(GENERATION_MODEL, {})).toBe(4);
  });

  it("routes Free non-admins to flash-lite when free tier is on", () => {
    expect(
      generationModelForCaller({ plan: "free", isAdmin: false, env: {} }),
    ).toBe(FALLBACK_GENERATION_MODEL);
    expect(
      generationModelForCaller({ plan: "free", isAdmin: true, env: {} }),
    ).toBe(GENERATION_MODEL);
    expect(
      generationModelForCaller({ plan: "pro", isAdmin: false, env: {} }),
    ).toBe(GENERATION_MODEL);
    expect(
      generationModelForCaller({
        plan: "free",
        isAdmin: false,
        env: { GEMINI_FREE_TIER: "false" },
      }),
    ).toBe(GENERATION_MODEL);
  });

  it("keeps Free monthly credits under the flash-lite daily-cap envelope", () => {
    // 25/day × 30 = 750
    expect(freeMonthlyCreditsFromDailyCaps({})).toBe(750);
  });
});

describe("Pacific midnight reset", () => {
  it("keys the Pacific calendar day correctly around UTC midnight", () => {
    const latePacific = new Date("2026-12-15T07:30:00.000Z");
    expect(pacificDayKey(latePacific)).toBe("2026-12-14");
    const afterMidnight = new Date("2026-12-15T08:00:00.000Z");
    expect(pacificDayKey(afterMidnight)).toBe("2026-12-15");
  });

  it("resolves pacificDayStart to the Pacific midnight instant", () => {
    const duringDay = new Date("2026-12-14T20:00:00.000Z");
    const start = pacificDayStart(duringDay);
    expect(pacificDayKey(start)).toBe("2026-12-14");
    expect(pacificDayKey(new Date(start.getTime() - 1))).toBe("2026-12-13");
    expect(start.toISOString()).toBe("2026-12-14T08:00:00.000Z");
  });

  it("nextPacificMidnight is the following Pacific day start", () => {
    const duringDay = new Date("2026-12-14T20:00:00.000Z");
    const next = nextPacificMidnight(duringDay);
    expect(next.toISOString()).toBe("2026-12-15T08:00:00.000Z");
    expect(pacificDayKey(next)).toBe("2026-12-15");
  });

  it("counts reset across the Pacific day boundary", () => {
    const before = new Date("2026-12-15T07:59:59.000Z");
    const after = new Date("2026-12-15T08:00:00.000Z");
    expect(pacificDayStart(before).toISOString()).toBe(
      "2026-12-14T08:00:00.000Z",
    );
    expect(pacificDayStart(after).toISOString()).toBe(
      "2026-12-15T08:00:00.000Z",
    );
  });
});

describe("error messages", () => {
  it("DailyFreeLimitError uses the friendly daily message", () => {
    const resetsAt = new Date("2026-12-15T08:00:00.000Z");
    const error = new DailyFreeLimitError({
      model: FALLBACK_GENERATION_MODEL,
      used: 25,
      limit: 25,
      resetsAt,
    });
    expect(error.message).toMatch(/^Daily free AI limit reached, resets at /);
    expect(error.resetsAt).toEqual(resetsAt);
  });

  it("FreeTierBusyError uses the busy message", () => {
    const error = new FreeTierBusyError({
      model: FALLBACK_GENERATION_MODEL,
      reason: "tpm",
    });
    expect(error.message).toBe("AI is busy, try again in a minute");
    expect(error.reason).toBe("tpm");
  });
});
