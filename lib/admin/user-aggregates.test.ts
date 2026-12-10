/* eslint-disable import/no-extraneous-dependencies -- vitest is a test-only import */
import { describe, expect, it } from "vitest";
import { PgDialect } from "drizzle-orm/pg-core";

import {
  aiCostMicroUsdSubquery,
  aiRequestCountSubquery,
  brokenTaskCountSubqueryUnqualified,
  lastActiveAtSubquery,
  taskCountSubquery,
} from "./user-aggregates";

const dialect = new PgDialect();

describe("admin user aggregate subqueries", () => {
  it("qualifies the outer user id so it does not bind to the inner row id", () => {
    const taskSql = dialect.sqlToQuery(taskCountSubquery()).sql;
    expect(taskSql).toContain('"user"."id"');
    expect(taskSql).not.toMatch(/"user_id"\s*=\s*"id"/);

    const broken = dialect.sqlToQuery(brokenTaskCountSubqueryUnqualified()).sql;
    expect(broken).toMatch(/"user_id"\s*=\s*"id"/);

    [
      aiRequestCountSubquery(),
      aiCostMicroUsdSubquery(),
      lastActiveAtSubquery(),
    ].forEach((fragment) => {
      const rendered = dialect.sqlToQuery(fragment).sql;
      expect(rendered).toContain('"user"."id"');
      expect(rendered).not.toMatch(/"user_id"\s*=\s*"id"/);
    });
  });
});
