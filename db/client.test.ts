import { afterEach, describe, expect, it } from "vitest";

import {
  assertRuntimeDatabase,
  getDb,
  isBuildTime,
  setDbForTests,
} from "./client";

describe("db client runtime guards", () => {
  afterEach(() => {
    setDbForTests(null);
    delete process.env.NEXT_PHASE;
    delete process.env.DATABASE_URL;
    delete process.env.DATABASE_URL_UNPOOLED;
  });

  it("detects next build phase", () => {
    process.env.NEXT_PHASE = "phase-production-build";
    expect(isBuildTime()).toBe(true);
  });

  it("allows a build-time placeholder when DATABASE_URL is missing", () => {
    process.env.NEXT_PHASE = "phase-production-build";
    const db = getDb();
    expect(db).toBeTruthy();
  });

  it("refuses the placeholder at runtime when DATABASE_URL is missing", () => {
    expect(() => assertRuntimeDatabase()).toThrow(/DATABASE_URL/);
  });

  it("passes assertRuntimeDatabase when DATABASE_URL is set", () => {
    process.env.DATABASE_URL =
      "postgresql://aissist:aissist@127.0.0.1:5432/aissist";
    expect(() => assertRuntimeDatabase()).not.toThrow();
  });
});
