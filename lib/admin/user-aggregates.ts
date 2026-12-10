import { sql, type SQL } from "drizzle-orm";

import { aiCalls, session, todos } from "@/db/schema";

/**
 * Outer `user.id` must be schema-qualified inside correlated subqueries.
 * Drizzle's `${user.id}` expands to bare `"id"`, which then binds to the
 * inner table's primary key (e.g. todos.id) and zeros out the aggregates.
 */
export const OUTER_USER_ID_SQL = sql.raw('"user"."id"');

export function taskCountSubquery(): SQL<number> {
  return sql<number>`(select count(*)::int from ${todos} where ${todos.userId} = ${OUTER_USER_ID_SQL})`;
}

export function aiRequestCountSubquery(): SQL<number> {
  return sql<number>`(select count(*)::int from ${aiCalls} where ${aiCalls.userId} = ${OUTER_USER_ID_SQL})`;
}

export function aiCostMicroUsdSubquery(): SQL<number> {
  return sql<number>`(select coalesce(sum(${aiCalls.costMicroUsd}), 0)::int from ${aiCalls} where ${aiCalls.userId} = ${OUTER_USER_ID_SQL})`;
}

export function lastActiveAtSubquery(): SQL<Date | null> {
  return sql<Date | null>`(select max(${session.updatedAt}) from ${session} where ${session.userId} = ${OUTER_USER_ID_SQL})`;
}

/** Broken form kept for the regression test that proves the bug. */
export function brokenTaskCountSubqueryUnqualified(): SQL<number> {
  return sql<number>`(select count(*)::int from ${todos} where ${todos.userId} = "id")`;
}
