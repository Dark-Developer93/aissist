/* eslint-disable import/no-extraneous-dependencies -- vitest is a test-only import */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_ADMIN_EMAILS, isAdminEmail, parseAdminEmails } from "./admin";

describe("isAdminEmail", () => {
  beforeEach(() => {
    // Isolate from whatever ADMIN_EMAILS the host/CI process may have set.
    vi.stubEnv("ADMIN_EMAILS", "");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("allows the default admin", () => {
    expect(DEFAULT_ADMIN_EMAILS).toContain("eng.abdullahhasan2016@gmail.com");
    expect(isAdminEmail("eng.abdullahhasan2016@gmail.com")).toBe(true);
  });

  it("ignores case and surrounding spaces", () => {
    expect(isAdminEmail("  Eng.AbdullahHasan2016@Gmail.com ")).toBe(true);
  });

  it("denies other users", () => {
    expect(isAdminEmail("someone@example.com")).toBe(false);
    expect(isAdminEmail("eng.abdullahhasan2016+x@gmail.com")).toBe(false);
  });

  it("denies a missing or empty email", () => {
    expect(isAdminEmail(undefined)).toBe(false);
    expect(isAdminEmail(null)).toBe(false);
    expect(isAdminEmail("")).toBe(false);
    expect(isAdminEmail("   ")).toBe(false);
  });

  it("lets ADMIN_EMAILS replace the default list, and ignores a blank value", () => {
    expect(
      isAdminEmail("ops@example.com", "ops@example.com, other@example.com"),
    ).toBe(true);
    expect(
      isAdminEmail("other@example.com", "ops@example.com, other@example.com"),
    ).toBe(true);
    expect(
      isAdminEmail("eng.abdullahhasan2016@gmail.com", "ops@example.com"),
    ).toBe(false);
    expect(parseAdminEmails("")).toEqual(["eng.abdullahhasan2016@gmail.com"]);
    expect(parseAdminEmails(" , ")).toEqual([
      "eng.abdullahhasan2016@gmail.com",
    ]);
  });

  it("reads process.env.ADMIN_EMAILS when no override is passed", () => {
    vi.stubEnv("ADMIN_EMAILS", "env-only@example.com");
    expect(isAdminEmail("env-only@example.com")).toBe(true);
    expect(isAdminEmail("eng.abdullahhasan2016@gmail.com")).toBe(false);
  });
});
