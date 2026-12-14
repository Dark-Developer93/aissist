import { describe, expect, it } from "vitest";

import { slugifyOrgName } from "./slug";
import { hashInviteToken, createInviteToken } from "./tokens";

describe("slugifyOrgName", () => {
  it("builds a URL-safe slug", () => {
    expect(slugifyOrgName("Acme Robotics!")).toBe("acme-robotics");
    expect(slugifyOrgName("  ")).toBe("org");
  });
});

describe("invite tokens", () => {
  it("hashes tokens consistently and uniquely", () => {
    const a = createInviteToken();
    const b = createInviteToken();
    expect(a).not.toEqual(b);
    expect(hashInviteToken(a)).toHaveLength(64);
    expect(hashInviteToken(a)).toBe(hashInviteToken(a));
    expect(hashInviteToken(a)).not.toBe(hashInviteToken(b));
  });
});
