/* eslint-disable import/no-extraneous-dependencies -- vitest is a test-only import */
import { describe, expect, it } from "vitest";

import type { AppDb } from "@/db/client";
import type { AccessContext } from "@/lib/data/access";

import { neonOwnershipDb } from "./chatData";

const base = {
  createdAt: new Date("2026-12-01T00:00:00Z"),
  projectId: "proj_1",
  labelId: "lbl_1",
  taskName: "Ship it",
  description: null,
  dueDate: new Date("2026-12-20T00:00:00Z"),
  priority: 2,
  isCompleted: false,
  planOrder: null,
};

/** Fake db whose every select returns `row`. */
function dbReturning(row: Record<string, unknown>): AppDb {
  return {
    select: () => ({
      from: () => ({ where: () => ({ limit: async () => [row] }) }),
    }),
  } as unknown as AppDb;
}

function access(userId: string, orgId: string | null): AccessContext {
  return {
    userId,
    orgId,
    role: orgId ? "member" : null,
    orgName: null,
    orgPlan: null,
    orgSeats: null,
    orgAiCap: null,
    memberAiCap: null,
  };
}

describe("assistant workspace scoping", () => {
  it("personal chat can't see the user's own org tasks", async () => {
    const db = dbReturning({
      ...base,
      id: "todo_1",
      userId: "u1",
      orgId: "org_1",
    });
    const doc = await neonOwnershipDb(db, access("u1", null)).get(
      "todo_1" as never,
    );
    expect(doc).toBeNull();
  });

  it("org chat sees a teammate's org task as workable", async () => {
    const db = dbReturning({
      ...base,
      id: "todo_1",
      userId: "u2",
      orgId: "org_1",
    });
    const doc = (await neonOwnershipDb(db, access("u1", "org_1")).get(
      "todo_1" as never,
    )) as { userId: string } | null;
    expect(doc?.userId).toBe("u1");
  });

  it("org chat can't see another org's tasks", async () => {
    const db = dbReturning({
      ...base,
      id: "todo_1",
      userId: "u1",
      orgId: "org_2",
    });
    const doc = await neonOwnershipDb(db, access("u1", "org_1")).get(
      "todo_1" as never,
    );
    expect(doc).toBeNull();
  });

  it("personal chat sees the user's personal tasks only", async () => {
    const mine = dbReturning({
      ...base,
      id: "todo_1",
      userId: "u1",
      orgId: null,
    });
    const theirs = dbReturning({
      ...base,
      id: "todo_1",
      userId: "u2",
      orgId: null,
    });
    const scope = access("u1", null);
    expect(
      await neonOwnershipDb(mine, scope).get("todo_1" as never),
    ).not.toBeNull();
    expect(
      await neonOwnershipDb(theirs, scope).get("todo_1" as never),
    ).toBeNull();
  });
});
