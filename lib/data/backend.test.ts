import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { getDataBackend, isNeonDataBackend } from "./backend";

describe("data backend flag", () => {
  const previous = process.env.NEXT_PUBLIC_DATA_BACKEND;

  beforeEach(() => {
    delete process.env.NEXT_PUBLIC_DATA_BACKEND;
  });

  afterEach(() => {
    if (previous === undefined) {
      delete process.env.NEXT_PUBLIC_DATA_BACKEND;
    } else {
      process.env.NEXT_PUBLIC_DATA_BACKEND = previous;
    }
  });

  it("defaults to convex", () => {
    delete process.env.NEXT_PUBLIC_DATA_BACKEND;
    expect(getDataBackend()).toBe("convex");
    expect(isNeonDataBackend()).toBe(false);
  });

  it("switches to neon when env is set", () => {
    process.env.NEXT_PUBLIC_DATA_BACKEND = "neon";
    expect(getDataBackend()).toBe("neon");
    expect(isNeonDataBackend()).toBe(true);
  });

  it("treats unknown values as convex", () => {
    process.env.NEXT_PUBLIC_DATA_BACKEND = "postgres";
    expect(getDataBackend()).toBe("convex");
    expect(isNeonDataBackend()).toBe(false);
  });
});
