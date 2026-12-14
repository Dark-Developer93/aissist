/* eslint-disable import/no-extraneous-dependencies -- vitest is a test-only import */
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AppDb } from "@/db/client";
import { FALLBACK_GENERATION_MODEL } from "@/convex/lib/gemini";
import { DailyFreeLimitError, FreeTierBusyError } from "@/lib/ai/freeTier";

const mockIsEnabled = vi.fn(() => true);
const mockPerUserDailyCap = vi.fn(() => 25);
const mockGlobalRpdGuard = vi.fn(() => 450);
const mockGlobalRpmGuard = vi.fn(() => 12);
const mockGlobalTpmGuard = vi.fn(() => 200_000);
const mockPacificDayStart = vi.fn(() => new Date("2026-12-14T08:00:00.000Z"));
const mockNextPacificMidnight = vi.fn(
  () => new Date("2026-12-15T08:00:00.000Z"),
);

vi.mock("@/lib/ai/freeTier", async () => {
  const actual =
    await vi.importActual<typeof import("@/lib/ai/freeTier")>(
      "@/lib/ai/freeTier",
    );
  return {
    ...actual,
    isGeminiFreeTierEnabled: () => mockIsEnabled(),
    perUserDailyCap: () => mockPerUserDailyCap(),
    globalRpdGuardLimit: () => mockGlobalRpdGuard(),
    globalRpmGuardLimit: () => mockGlobalRpmGuard(),
    globalTpmGuardLimit: () => mockGlobalTpmGuard(),
    pacificDayStart: () => mockPacificDayStart(),
    nextPacificMidnight: () => mockNextPacificMidnight(),
  };
});

type CountPlan = {
  /** Order: RPM count, TPM sum, RPD count, optional per-user count. */
  counts: number[];
  users?: Array<{ role?: string; plan?: string }>;
};

/**
 * Stub DB: count/sum queries `await select().from().where()` (thenable);
 * user lookups use `.where().limit(1)` and must not consume a count slot.
 */
function makeDb(plan: CountPlan): AppDb {
  let countIdx = 0;
  let userIdx = 0;

  const select = vi.fn().mockImplementation(() => {
    const from = vi.fn().mockImplementation(() => {
      const where = vi.fn().mockImplementation(() => {
        const limit = vi.fn().mockImplementation(async () => {
          const row = plan.users?.[userIdx] ?? {
            role: "user",
            plan: "free",
          };
          userIdx += 1;
          return [row];
        });
        return {
          limit,
          orderBy: vi.fn(),
          groupBy: vi.fn(),
          then(
            onFulfilled: (value: unknown) => unknown,
            onRejected?: (reason: unknown) => unknown,
          ) {
            const value = [{ value: plan.counts[countIdx] ?? 0 }];
            countIdx += 1;
            return Promise.resolve(value).then(onFulfilled, onRejected);
          },
        };
      });
      return { where };
    });
    return { from };
  });

  return { select } as unknown as AppDb;
}

describe("assertFreeTierAllowed", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockIsEnabled.mockReturnValue(true);
    mockPerUserDailyCap.mockReturnValue(25);
    mockGlobalRpdGuard.mockReturnValue(450);
    mockGlobalRpmGuard.mockReturnValue(12);
    mockGlobalTpmGuard.mockReturnValue(200_000);
  });

  it("is a no-op when free-tier protection is disabled", async () => {
    mockIsEnabled.mockReturnValue(false);
    const { assertFreeTierAllowed } = await import("./freeTierGuard");
    await expect(
      assertFreeTierAllowed(
        makeDb({ counts: [] }),
        "u1",
        FALLBACK_GENERATION_MODEL,
      ),
    ).resolves.toBeUndefined();
  });

  it("throws FreeTierBusyError when app-wide RPM guard is hit", async () => {
    const { assertFreeTierAllowed } = await import("./freeTierGuard");
    await expect(
      assertFreeTierAllowed(
        makeDb({ counts: [12] }),
        "u1",
        FALLBACK_GENERATION_MODEL,
      ),
    ).rejects.toBeInstanceOf(FreeTierBusyError);
  });

  it("throws FreeTierBusyError when app-wide TPM guard is hit", async () => {
    const { assertFreeTierAllowed } = await import("./freeTierGuard");
    // RPM ok (0), TPM at guard
    await expect(
      assertFreeTierAllowed(
        makeDb({ counts: [0, 200_000] }),
        "u1",
        FALLBACK_GENERATION_MODEL,
      ),
    ).rejects.toMatchObject({
      name: "FreeTierBusyError",
      reason: "tpm",
      message: "AI is busy, try again in a minute",
    });
  });

  it("throws FreeTierBusyError when app-wide RPD guard is hit", async () => {
    const { assertFreeTierAllowed } = await import("./freeTierGuard");
    // RPM 0, TPM 0, RPD at guard
    await expect(
      assertFreeTierAllowed(
        makeDb({ counts: [0, 0, 450] }),
        "u1",
        FALLBACK_GENERATION_MODEL,
      ),
    ).rejects.toMatchObject({
      name: "FreeTierBusyError",
      reason: "rpd",
      message: "AI is busy, try again in a minute",
    });
  });

  it("throws DailyFreeLimitError when a Free user hits their daily share", async () => {
    const { assertFreeTierAllowed } = await import("./freeTierGuard");
    await expect(
      assertFreeTierAllowed(
        makeDb({
          counts: [0, 0, 10, 25],
          users: [{ role: "user", plan: "free" }],
        }),
        "u1",
        FALLBACK_GENERATION_MODEL,
      ),
    ).rejects.toBeInstanceOf(DailyFreeLimitError);
  });

  it("lets admins bypass the per-user daily cap but not the global guard", async () => {
    const { assertFreeTierAllowed } = await import("./freeTierGuard");
    await expect(
      assertFreeTierAllowed(
        makeDb({
          counts: [0, 0, 10],
          users: [{ role: "admin", plan: "free" }],
        }),
        "admin1",
        FALLBACK_GENERATION_MODEL,
      ),
    ).resolves.toBeUndefined();

    await expect(
      assertFreeTierAllowed(
        makeDb({ counts: [0, 0, 450] }),
        "admin1",
        FALLBACK_GENERATION_MODEL,
      ),
    ).rejects.toBeInstanceOf(FreeTierBusyError);
  });

  it("skips the per-user daily cap for non-free plans", async () => {
    const { assertFreeTierAllowed } = await import("./freeTierGuard");
    await expect(
      assertFreeTierAllowed(
        makeDb({
          counts: [0, 0, 10],
          users: [{ role: "user", plan: "pro" }],
        }),
        "pro1",
        FALLBACK_GENERATION_MODEL,
      ),
    ).resolves.toBeUndefined();
  });

  it("allows a Free user under all free-tier budgets", async () => {
    const { assertFreeTierAllowed } = await import("./freeTierGuard");
    await expect(
      assertFreeTierAllowed(
        makeDb({
          counts: [0, 1000, 10, 3],
          users: [{ role: "user", plan: "free" }],
        }),
        "u1",
        FALLBACK_GENERATION_MODEL,
      ),
    ).resolves.toBeUndefined();
  });
});
