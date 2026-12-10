import { describe, expect, it } from "vitest";

import { DEFAULT_ADMIN_EMAILS, isAdminEmail, parseAdminEmails } from "./admin";

describe("isAdminEmail", () => {
  it("allows the default admin", () => {
    expect(DEFAULT_ADMIN_EMAILS).toContain("eng.abdullahhasan2016@gmail.com");
    expect(isAdminEmail("eng.abdullahhasan2016@gmail.com", undefined)).toBe(
      true,
    );
  });

  it("ignores case and surrounding spaces", () => {
    expect(isAdminEmail("  Eng.AbdullahHasan2016@Gmail.com ", undefined)).toBe(
      true,
    );
  });

  it("denies other users", () => {
    expect(isAdminEmail("someone@example.com", undefined)).toBe(false);
    expect(isAdminEmail("eng.abdullahhasan2016+x@gmail.com", undefined)).toBe(
      false,
    );
  });

  it("denies a missing or empty email", () => {
    expect(isAdminEmail(undefined, undefined)).toBe(false);
    expect(isAdminEmail(null, undefined)).toBe(false);
    expect(isAdminEmail("", undefined)).toBe(false);
    expect(isAdminEmail("   ", undefined)).toBe(false);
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
});
