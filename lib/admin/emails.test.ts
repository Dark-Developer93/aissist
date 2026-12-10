/* eslint-disable import/no-extraneous-dependencies -- vitest is a test-only import */
import { describe, expect, it } from "vitest";

import {
  isBootstrapAdminEmail,
  normalizeEmail,
  parseAdminEmails,
} from "./emails";

describe("admin emails bootstrap", () => {
  it("normalizes email casing and whitespace", () => {
    expect(normalizeEmail("  Ada@Example.COM ")).toBe("ada@example.com");
  });

  it("parses comma-separated ADMIN_EMAILS and dedupes", () => {
    expect(
      parseAdminEmails(
        "eng.abdullahhasan2016@gmail.com, abdullah@wemaad.net, eng.abdullahhasan2016@gmail.com",
      ),
    ).toEqual(["eng.abdullahhasan2016@gmail.com", "abdullah@wemaad.net"]);
  });

  it("does not hard-code example emails when env is empty", () => {
    expect(parseAdminEmails(undefined)).toEqual([]);
    expect(parseAdminEmails("")).toEqual([]);
    expect(parseAdminEmails("   ")).toEqual([]);
    expect(
      isBootstrapAdminEmail("eng.abdullahhasan2016@gmail.com", undefined),
    ).toBe(false);
  });

  it("matches only listed bootstrap emails", () => {
    const env = "eng.abdullahhasan2016@gmail.com,abdullah@wemaad.net";
    expect(isBootstrapAdminEmail("Abdullah@wemaad.net", env)).toBe(true);
    expect(isBootstrapAdminEmail("other@example.com", env)).toBe(false);
  });
});
