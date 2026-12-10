import { describe, expect, it } from "vitest";

import { parseEmailFrom } from "./from";

describe("parseEmailFrom", () => {
  it("parses Name <address> without duplicating the local part", () => {
    expect(parseEmailFrom("aissist <aissist@wemaad.net>")).toEqual({
      name: "aissist",
      address: "aissist@wemaad.net",
    });
  });

  it("parses quoted display names", () => {
    expect(parseEmailFrom('"AIssist App" <hello@example.com>')).toEqual({
      name: "AIssist App",
      address: "hello@example.com",
    });
  });

  it("passes a bare address through", () => {
    expect(parseEmailFrom("aissist@wemaad.net")).toEqual({
      address: "aissist@wemaad.net",
    });
  });

  it("rejects empty input", () => {
    expect(() => parseEmailFrom("   ")).toThrow(/empty/i);
  });
});
