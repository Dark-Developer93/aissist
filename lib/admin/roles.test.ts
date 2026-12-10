/* eslint-disable import/no-extraneous-dependencies -- vitest is a test-only import */
import { describe, expect, it } from "vitest";

import {
  AdminGuardError,
  assertCanDemoteAdmin,
  assertCanRemoveAdminAccess,
  isAdminRole,
  parseAppRole,
} from "./roles";

describe("admin role guards", () => {
  it("recognizes admin role", () => {
    expect(isAdminRole("admin")).toBe(true);
    expect(isAdminRole("user")).toBe(false);
    expect(isAdminRole(null)).toBe(false);
    expect(parseAppRole("admin")).toBe("admin");
    expect(parseAppRole("nope")).toBeNull();
  });

  it("blocks self-demotion", () => {
    expect(() =>
      assertCanDemoteAdmin({
        actorUserId: "a1",
        targetUserId: "a1",
        targetIsAdmin: true,
        adminCount: 3,
      }),
    ).toThrow(AdminGuardError);
  });

  it("blocks demoting the last admin", () => {
    expect(() =>
      assertCanDemoteAdmin({
        actorUserId: "a1",
        targetUserId: "a2",
        targetIsAdmin: true,
        adminCount: 1,
      }),
    ).toThrow(/last remaining admin/);
  });

  it("allows demoting another admin when more than one remain", () => {
    expect(() =>
      assertCanDemoteAdmin({
        actorUserId: "a1",
        targetUserId: "a2",
        targetIsAdmin: true,
        adminCount: 2,
      }),
    ).not.toThrow();
  });

  it("blocks banning or deleting the last admin", () => {
    expect(() =>
      assertCanRemoveAdminAccess({
        actorUserId: "a1",
        targetUserId: "a2",
        targetIsAdmin: true,
        adminCount: 1,
        action: "ban",
      }),
    ).toThrow(AdminGuardError);

    expect(() =>
      assertCanRemoveAdminAccess({
        actorUserId: "a1",
        targetUserId: "a1",
        targetIsAdmin: true,
        adminCount: 2,
        action: "delete",
      }),
    ).toThrow(/cannot delete your own/i);
  });

  it("allows demoting or banning another admin when two admins remain", () => {
    expect(() =>
      assertCanDemoteAdmin({
        actorUserId: "a1",
        targetUserId: "a2",
        targetIsAdmin: true,
        adminCount: 2,
      }),
    ).not.toThrow();

    expect(() =>
      assertCanRemoveAdminAccess({
        actorUserId: "a1",
        targetUserId: "a2",
        targetIsAdmin: true,
        adminCount: 2,
        action: "ban",
      }),
    ).not.toThrow();
  });
});
