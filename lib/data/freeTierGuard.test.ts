/* eslint-disable import/no-extraneous-dependencies -- vitest is a test-only import */
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AppDb } from "@/db/client";
import { GENERATION_MODEL } from "@/convex/lib/gemini";
import { DailyFreeLimitError, FreeTierBusyError } from "@/lib/ai/freeTier";

const mockIsEnabled = vi.fn(() => true);
const mockPerUserDailyCap = vi.fn(() => 12);
const mockGlobalRpdGuard = vi.fn(() => 225);
const mockGlobalRpmGuard = vi.fn(() => 8);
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
    pacificDayStart: () => mockPacificDayStart(),
    nextPacificMidnight: () => mockNextPacificMidnight(),
  };
});

type CountPlan = {
  /** Order of count(*) results from successive select().from()... queries. */
  counts: number[];
  /** user.role / user.plan lookups in order. */
  users?: Array<{ role?: string; plan?: string }>;
};

/**
 * Stub DB: count queries `await select().from().where()` (thenable);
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
    mockPerUserDailyCap.mockReturnValue(12);
    mockGlobalRpdGuard.mockReturnValue(225);
    mockGlobalRpmGuard.mockReturnValue(8);
  });

  it("is a no-op when free-tier protection is disabled", async () => {
    mockIsEnabled.mockReturnValue(false);
    const { assertFreeTierAllowed } = await import("./freeTierGuard");
    await expect(
      assertFreeTierAllowed(makeDb({ counts: [] }), "u1", GENERATION_MODEL),
    ).resolves.toBeUndefined();
  });

  it("throws FreeTierBusyError when app-wide RPM guard is hit", async () => {
    const { assertFreeTierAllowed } = await import("./freeTierGuard");
    // First count = RPM window (8 >= 8)
    await expect(
      assertFreeTierAllowed(makeDb({ counts: [8] }), "u1", GENERATION_MODEL),
    ).rejects.toBeInstanceOf(FreeTierBusyError);
  });

  it("throws FreeTierBusyError when app-wide RPD guard is hit", async () => {
    const { assertFreeTierAllowed } = await import("./freeTierGuard");
    // RPM ok (0), RPD at guard (225)
    await expect(
      assertFreeTierAllowed(
        makeDb({ counts: [0, 225] }),
        "u1",
        GENERATION_MODEL,
      ),
    ).rejects.toMatchObject({
      name: "FreeTierBusyError",
      reason: "rpd",
      message: "AI is busy, try again in a minute",
    });
  });

  it("throws DailyFreeLimitError when a Free user hits their daily share", async () => {
    const { assertFreeTierAllowed } = await import("./freeTierGuard");
    // RPM 0, RPD 10, user lookup (role), plan lookup, user daily count 12
    await expect(
      assertFreeTierAllowed(
        makeDb({
          counts: [0, 10, 12],
          users: [{ role: "user" }, { plan: "free" }],
        }),
        "u1",
        GENERATION_MODEL,
      ),
    ).rejects.toBeInstanceOf(DailyFreeLimitError);
  });

  it("lets admins bypass the per-user daily cap but not the global guard", async () => {
    const { assertFreeTierAllowed } = await import("./freeTierGuard");
    // RPM 0, RPD 10, admin role → skip per-user
    await expect(
      assertFreeTierAllowed(
        makeDb({
          counts: [0, 10],
          users: [{ role: "admin" }],
        }),
        "admin1",
        GENERATION_MODEL,
      ),
    ).resolves.toBeUndefined();

    // Global RPD still blocks admins
    await expect(
      assertFreeTierAllowed(
        makeDb({ counts: [0, 225] }),
        "admin1",
        GENERATION_MODEL,
      ),
    ).rejects.toBeInstanceOf(FreeTierBusyError);
  });

  it("skips the per-user daily cap for non-free plans", async () => {
    const { assertFreeTierAllowed } = await import("./freeTierGuard");
    await expect(
      assertFreeTierAllowed(
        makeDb({
          counts: [0, 10],
          users: [{ role: "user" }, { plan: "pro" }],
        }),
        "pro1",
        GENERATION_MODEL,
      ),
    ).resolves.toBeUndefined();
  });

  it("allows a Free user under all free-tier budgets", async () => {
    const { assertFreeTierAllowed } = await import("./freeTierGuard");
    await expect(
      assertFreeTierAllowed(
        makeDb({
          counts: [0, 10, 3],
          users: [{ role: "user" }, { plan: "free" }],
        }),
        "u1",
        GENERATION_MODEL,
      ),
    ).resolves.toBeUndefined();
  });
});
