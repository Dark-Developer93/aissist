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
  });
});
