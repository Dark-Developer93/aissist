import { describe, expect, it } from "vitest";

import * as schema from "./index";

describe("drizzle schema", () => {
  it("exports auth and app tables used by the migration", () => {
    expect(schema.user).toBeDefined();
    expect(schema.session).toBeDefined();
    expect(schema.account).toBeDefined();
    expect(schema.verification).toBeDefined();
    expect(schema.rateLimit).toBeDefined();
    expect(schema.todos).toBeDefined();
    expect(schema.subTodos).toBeDefined();
    expect(schema.projects).toBeDefined();
    expect(schema.labels).toBeDefined();
    expect(schema.aiCalls).toBeDefined();
    expect(schema.modelPrices).toBeDefined();
    expect(schema.aiUsageMonthly).toBeDefined();
    expect(schema.userPreferences).toBeDefined();
    expect(schema.adminAuditLog).toBeDefined();
    expect(schema.orgs).toBeDefined();
    expect(schema.orgMembers).toBeDefined();
    expect(schema.orgInvites).toBeDefined();
    expect(schema.orgAuditLog).toBeDefined();
  });

  it("includes Better Auth admin plugin fields on user and session", () => {
    expect(schema.user.role).toBeDefined();
    expect(schema.user.banned).toBeDefined();
    expect(schema.user.banReason).toBeDefined();
    expect(schema.user.banExpires).toBeDefined();
    expect(schema.session.impersonatedBy).toBeDefined();
  });
});
