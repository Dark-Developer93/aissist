/* eslint-disable import/no-extraneous-dependencies -- vitest is a test-only import */
import { describe, expect, it } from "vitest";

import { DEFAULT_ORG_SEATS, seatsFullMessage } from "./orgs";

describe("org seats", () => {
  it("gives new orgs 5 seats", () => {
    expect(DEFAULT_ORG_SEATS).toBe(5);
  });

  it("explains a full org in plain words", () => {
    expect(seatsFullMessage(5)).toBe(
      "All 5 seats are used. Remove a member or ask for more seats.",
    );
    expect(seatsFullMessage(1)).toMatch(/only seat is used/);
  });
});
