import { describe, expect, it } from "vitest";

import {
  canManageMembers,
  canDeleteOrg,
  canReadScopedRow,
  canWriteScopedRow,
  isOrgRole,
  type AccessContext,
} from "./access";

const personal: AccessContext = {
  userId: "u1",
  orgId: null,
  role: null,
  orgName: null,
  orgPlan: null,
  orgSeats: null,
  orgAiCap: null,
  memberAiCap: null,
};

const orgMember: AccessContext = {
  userId: "u1",
  orgId: "org1",
  role: "member",
  orgName: "Acme",
  orgPlan: "team",
  orgSeats: 3,
  orgAiCap: null,
  memberAiCap: null,
};

const outsiderInOrg: AccessContext = {
  ...orgMember,
  userId: "u2",
  orgId: "org2",
};

describe("org roles", () => {
  it("recognizes roles and management permissions", () => {
    expect(isOrgRole("owner")).toBe(true);
    expect(isOrgRole("guest")).toBe(false);
    expect(canManageMembers("owner")).toBe(true);
    expect(canManageMembers("admin")).toBe(true);
    expect(canManageMembers("member")).toBe(false);
    expect(canDeleteOrg("owner")).toBe(true);
    expect(canDeleteOrg("admin")).toBe(false);
  });
});

describe("scoped row access", () => {
  it("keeps personal data private outside the owner's personal workspace", () => {
    const personalTodo = { userId: "u1", orgId: null as string | null };
    expect(canReadScopedRow(personalTodo, personal)).toBe(true);
    expect(canWriteScopedRow(personalTodo, personal)).toBe(true);

    // Another user in personal workspace cannot see it.
    expect(canReadScopedRow(personalTodo, { ...personal, userId: "u2" })).toBe(
      false,
    );

    // Org workspace must not leak personal rows.
    expect(canReadScopedRow(personalTodo, orgMember)).toBe(false);
    expect(canWriteScopedRow(personalTodo, orgMember)).toBe(false);
  });

  it("allows org members to read/write org rows and blocks non-members", () => {
    const orgTodo = { userId: "u9", orgId: "org1" };
    expect(canReadScopedRow(orgTodo, orgMember)).toBe(true);
    expect(canWriteScopedRow(orgTodo, orgMember)).toBe(true);

    expect(canReadScopedRow(orgTodo, outsiderInOrg)).toBe(false);
    expect(canWriteScopedRow(orgTodo, outsiderInOrg)).toBe(false);

    // Personal workspace cannot see org data.
    expect(canReadScopedRow(orgTodo, personal)).toBe(false);
  });

  it("treats system rows as readable but not writable", () => {
    const system = { userId: null, orgId: null, type: "system" };
    expect(canReadScopedRow(system, personal)).toBe(true);
    expect(canWriteScopedRow(system, personal)).toBe(false);
  });
});
