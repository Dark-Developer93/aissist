/* eslint-disable import/no-extraneous-dependencies -- vitest is a test-only import */
import { afterEach, describe, expect, it } from "vitest";

import { GENERATION_MODEL } from "@/convex/lib/gemini";
import {
  DailyFreeLimitError,
  FreeTierBusyError,
  freeMonthlyCreditsFromDailyCaps,
  freeUserDailyShare,
  getModelFreeTierLimits,
  globalRpdGuardLimit,
  globalRpmGuardLimit,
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

  it("uses PLACEHOLDER RPD/RPM and env overrides", () => {
    expect(getModelFreeTierLimits(GENERATION_MODEL, {})).toEqual({
      rpd: 250,
      rpm: 10,
    });
    expect(
      getModelFreeTierLimits(GENERATION_MODEL, {
        GEMINI_RPD_FLASH: "400",
        GEMINI_RPM_FLASH: "20",
      }),
    ).toEqual({ rpd: 400, rpm: 20 });
  });

  it("computes per-user daily cap as 5% of RPD (min 1)", () => {
    expect(freeUserDailyShare({})).toBe(0.05);
    // 250 * 0.05 = 12.5 → floor 12
    expect(perUserDailyCap(GENERATION_MODEL, {})).toBe(12);
    expect(
      perUserDailyCap(GENERATION_MODEL, {
        GEMINI_RPD_FLASH: "10",
        FREE_USER_DAILY_SHARE: "0.05",
      }),
    ).toBe(1); // max(1, floor(0.5))
  });

  it("computes global RPD (90%) and RPM (80%) guards", () => {
    expect(globalRpdGuardLimit(GENERATION_MODEL, {})).toBe(225); // floor(250*0.9)
    expect(globalRpmGuardLimit(GENERATION_MODEL, {})).toBe(8); // floor(10*0.8)
  });

  it("keeps Free monthly credits under the daily-cap envelope", () => {
    // 12/day × 30 = 360 ceiling from placeholders
    expect(freeMonthlyCreditsFromDailyCaps({})).toBe(360);
  });
});

describe("Pacific midnight reset", () => {
  it("keys the Pacific calendar day correctly around UTC midnight", () => {
    // 2026-12-15 07:30 UTC is still Dec 14 evening in Pacific (PST, UTC-8)
    const latePacific = new Date("2026-12-15T07:30:00.000Z");
    expect(pacificDayKey(latePacific)).toBe("2026-12-14");

    // 2026-12-15 08:00 UTC is midnight PST → Dec 15
    const afterMidnight = new Date("2026-12-15T08:00:00.000Z");
    expect(pacificDayKey(afterMidnight)).toBe("2026-12-15");
  });

  it("resolves pacificDayStart to the Pacific midnight instant", () => {
    const duringDay = new Date("2026-12-14T20:00:00.000Z"); // noon PST
    const start = pacificDayStart(duringDay);
    expect(pacificDayKey(start)).toBe("2026-12-14");
    expect(pacificDayKey(new Date(start.getTime() - 1))).toBe("2026-12-13");
    // PST (no DST in December): midnight Pacific = 08:00 UTC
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
      model: GENERATION_MODEL,
      used: 12,
      limit: 12,
      resetsAt,
    });
    expect(error.message).toMatch(/^Daily free AI limit reached, resets at /);
    expect(error.resetsAt).toEqual(resetsAt);
  });

  it("FreeTierBusyError uses the busy message", () => {
    const error = new FreeTierBusyError({
      model: GENERATION_MODEL,
      reason: "rpd",
    });
    expect(error.message).toBe("AI is busy, try again in a minute");
    expect(error.retryAfterSeconds).toBe(60);
  });
});
