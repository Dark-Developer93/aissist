import { describe, expect, it } from "vitest";

import { withOnboardingCallback } from "./verifyUrl";

describe("withOnboardingCallback", () => {
  it("rewrites bare / callback to onboarding", () => {
    const url =
      "https://example.com/api/auth/verify-email?token=abc&callbackURL=%2F";
    const fixed = withOnboardingCallback(url);
    expect(fixed).toContain("callbackURL=%2Floggedin%2Fstart");
  });

  it("rewrites /loggedin to onboarding", () => {
    const url =
      "https://example.com/api/auth/verify-email?token=abc&callbackURL=%2Floggedin";
    expect(withOnboardingCallback(url)).toContain(
      "callbackURL=%2Floggedin%2Fstart",
    );
  });

  it("leaves an existing onboarding callback alone", () => {
    const url =
      "https://example.com/api/auth/verify-email?token=abc&callbackURL=%2Floggedin%2Fstart";
    expect(withOnboardingCallback(url)).toBe(url);
  });
});
