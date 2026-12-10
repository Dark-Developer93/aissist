import { describe, expect, it } from "vitest";

import { isAssignable, isOwnedBy } from "./ownership";

describe("ownership helpers", () => {
  it("isOwnedBy requires matching userId", () => {
    expect(isOwnedBy({ userId: "u1" }, "u1")).toBe(true);
    expect(isOwnedBy({ userId: "u1" }, "u2")).toBe(false);
    expect(isOwnedBy(null, "u1")).toBe(false);
  });

  it("isAssignable allows system rows for any user", () => {
    expect(isAssignable({ userId: null, type: "system" }, "u1")).toBe(true);
    expect(isAssignable({ userId: "u1", type: "user" }, "u1")).toBe(true);
    expect(isAssignable({ userId: "u1", type: "user" }, "u2")).toBe(false);
  });
});
