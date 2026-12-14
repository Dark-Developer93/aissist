import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AppDb } from "@/db/client";
import { QuotaExceededError } from "@/lib/ai/quota";

const mockAssertWithinMonthlyQuota = vi.fn();
const mockHasMonthlyCreditsRemaining = vi.fn();
const mockAssertFreeTierAllowed = vi.fn();
const mockCanAttemptFreeTier = vi.fn();

vi.mock("@/lib/ai/quota", async () => {
  const actual =
    await vi.importActual<typeof import("@/lib/ai/quota")>("@/lib/ai/quota");
  return {
    ...actual,
    assertWithinMonthlyQuota: (...args: unknown[]) =>
      mockAssertWithinMonthlyQuota(...args),
    hasMonthlyCreditsRemaining: (...args: unknown[]) =>
      mockHasMonthlyCreditsRemaining(...args),
  };
});

vi.mock("@/lib/data/freeTierGuard", () => ({
  assertFreeTierAllowed: (...args: unknown[]) =>
    mockAssertFreeTierAllowed(...args),
  canAttemptFreeTier: (...args: unknown[]) => mockCanAttemptFreeTier(...args),
  resolveGenerationModel: async () => "gemini-3.5-flash-lite",
}));

/** DB stub whose select chain returns an empty recent-calls window. */
function makeDbUnderRateLimit(): AppDb {
  const orderBy = vi.fn().mockResolvedValue([]);
  const where = vi.fn().mockReturnValue({ orderBy });
  const from = vi.fn().mockReturnValue({ where });
  const select = vi.fn().mockReturnValue({ from });
  return { select } as unknown as AppDb;
}

/** DB stub that reports a full 12-call window (over the per-minute limit). */
function makeDbOverRateLimit(): AppDb {
  const oldest = new Date(Date.now() - 10_000);
  const rows = Array.from({ length: 12 }, () => ({ createdAt: oldest }));
  const orderBy = vi.fn().mockResolvedValue(rows);
  const where = vi.fn().mockReturnValue({ orderBy });
  const from = vi.fn().mockReturnValue({ where });
  const select = vi.fn().mockReturnValue({ from });
  return { select } as unknown as AppDb;
}

describe("assertAiCallAllowed", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAssertFreeTierAllowed.mockResolvedValue(undefined);
    mockCanAttemptFreeTier.mockResolvedValue(true);
  });

  it("throws QuotaExceededError when monthly credits are exhausted", async () => {
    const { assertAiCallAllowed } = await import("./aiCalls");
    mockAssertWithinMonthlyQuota.mockRejectedValue(
      new QuotaExceededError({
        plan: "free",
        month: "2026-12",
        creditsUsed: 200,
        creditsLimit: 200,
        remaining: 0,
        resetsAt: new Date("2027-01-01T00:00:00.000Z"),
      }),
    );

    await expect(
      assertAiCallAllowed(makeDbUnderRateLimit(), "u1"),
    ).rejects.toBeInstanceOf(QuotaExceededError);
  });

  it("throws RateLimitedError before checking free-tier or monthly quota", async () => {
    const { assertAiCallAllowed, RateLimitedError } = await import("./aiCalls");
    await expect(
      assertAiCallAllowed(makeDbOverRateLimit(), "u1"),
    ).rejects.toBeInstanceOf(RateLimitedError);
    expect(mockAssertFreeTierAllowed).not.toHaveBeenCalled();
    expect(mockAssertWithinMonthlyQuota).not.toHaveBeenCalled();
  });

  it("resolves when under rate limit, free-tier, and monthly budgets", async () => {
    const { assertAiCallAllowed } = await import("./aiCalls");
    mockAssertWithinMonthlyQuota.mockResolvedValue({
      plan: "free",
      month: "2026-12",
      creditsUsed: 10,
      creditsLimit: 200,
      remaining: 190,
      resetsAt: new Date("2027-01-01T00:00:00.000Z"),
    });

    await expect(
      assertAiCallAllowed(makeDbUnderRateLimit(), "u1"),
    ).resolves.toBeUndefined();
    expect(mockAssertFreeTierAllowed).toHaveBeenCalled();
  });
});

describe("canAttemptSoftAiCall", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAssertFreeTierAllowed.mockResolvedValue(undefined);
    mockCanAttemptFreeTier.mockResolvedValue(true);
  });

  it("returns false when out of monthly credits", async () => {
    const { canAttemptSoftAiCall } = await import("./aiCalls");
    mockHasMonthlyCreditsRemaining.mockResolvedValue(false);
    await expect(
      canAttemptSoftAiCall(makeDbUnderRateLimit(), "u1"),
    ).resolves.toBe(false);
  });

  it("returns true when rate limit, free-tier, and credits allow it", async () => {
    const { canAttemptSoftAiCall } = await import("./aiCalls");
    mockHasMonthlyCreditsRemaining.mockResolvedValue(true);
    await expect(
      canAttemptSoftAiCall(makeDbUnderRateLimit(), "u1"),
    ).resolves.toBe(true);
  });

  it("returns false when the per-minute budget is spent", async () => {
    const { canAttemptSoftAiCall } = await import("./aiCalls");
    mockHasMonthlyCreditsRemaining.mockResolvedValue(true);
    await expect(
      canAttemptSoftAiCall(makeDbOverRateLimit(), "u1"),
    ).resolves.toBe(false);
    expect(mockCanAttemptFreeTier).not.toHaveBeenCalled();
    expect(mockHasMonthlyCreditsRemaining).not.toHaveBeenCalled();
  });

  it("returns false when free-tier guards block the call", async () => {
    const { canAttemptSoftAiCall } = await import("./aiCalls");
    mockCanAttemptFreeTier.mockResolvedValue(false);
    mockHasMonthlyCreditsRemaining.mockResolvedValue(true);
    await expect(
      canAttemptSoftAiCall(makeDbUnderRateLimit(), "u1"),
    ).resolves.toBe(false);
    expect(mockHasMonthlyCreditsRemaining).not.toHaveBeenCalled();
  });
});
