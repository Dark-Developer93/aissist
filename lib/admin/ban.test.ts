/* eslint-disable import/no-extraneous-dependencies -- vitest is a test-only import */
import { describe, expect, it } from "vitest";

import { isBanCurrentlyActive } from "./ban";

describe("isBanCurrentlyActive", () => {
  const now = new Date("2026-12-10T12:00:00.000Z");

  it("is inactive when banned is false", () => {
    expect(isBanCurrentlyActive(false, null, now)).toBe(false);
    expect(isBanCurrentlyActive(false, new Date("2099-01-01"), now)).toBe(
      false,
    );
  });

  it("treats a ban with no expiry as permanent", () => {
    expect(isBanCurrentlyActive(true, null, now)).toBe(true);
    expect(isBanCurrentlyActive(true, undefined, now)).toBe(true);
  });

  it("respects banExpires in the future and past", () => {
    expect(
      isBanCurrentlyActive(true, new Date("2026-12-11T00:00:00.000Z"), now),
    ).toBe(true);
    expect(
      isBanCurrentlyActive(true, new Date("2026-12-09T00:00:00.000Z"), now),
    ).toBe(false);
    expect(isBanCurrentlyActive(true, "2026-12-11T00:00:00.000Z", now)).toBe(
      true,
    );
  });
});
