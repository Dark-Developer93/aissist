import { afterEach, describe, expect, it } from "vitest";

import { getDataBackend, isNeonDataBackend } from "./backend";

describe("data backend flag", () => {
  afterEach(() => {
    delete process.env.NEXT_PUBLIC_DATA_BACKEND;
  });

  it("defaults to convex", () => {
    expect(getDataBackend()).toBe("convex");
    expect(isNeonDataBackend()).toBe(false);
  });

  it("switches to neon when env is set", () => {
    process.env.NEXT_PUBLIC_DATA_BACKEND = "neon";
    expect(getDataBackend()).toBe("neon");
    expect(isNeonDataBackend()).toBe(true);
  });
});
