/* eslint-disable import/no-extraneous-dependencies -- vitest is a test-only import */
import { describe, expect, it, vi } from "vitest";

import { buildAuditLogValues, writeAuditLog } from "./audit";

vi.mock("@/lib/ids", () => ({
  createId: () => "audit_test_id",
}));

describe("admin audit logging", () => {
  it("builds audit rows with stringified metadata", () => {
    const row = buildAuditLogValues({
      actorUserId: "admin1",
      actorEmail: "admin@example.com",
      action: "set_role",
      targetUserId: "user2",
      targetEmail: "user@example.com",
      metadata: { from: "user", to: "admin" },
    });

    expect(row).toEqual({
      id: "audit_test_id",
      actorUserId: "admin1",
      actorEmail: "admin@example.com",
      action: "set_role",
      targetUserId: "user2",
      targetEmail: "user@example.com",
      metadata: JSON.stringify({ from: "user", to: "admin" }),
    });
  });

  it("writes through the db insert mock", async () => {
    const values: unknown[] = [];
    const db = {
      insert: () => ({
        values: async (row: unknown) => {
          values.push(row);
        },
      }),
    };

    await writeAuditLog(db as never, {
      actorUserId: "admin1",
      actorEmail: "admin@example.com",
      action: "ban",
      targetUserId: "user2",
      targetEmail: "user@example.com",
      metadata: { reason: "spam" },
    });

    expect(values).toHaveLength(1);
    expect(values[0]).toMatchObject({
      action: "ban",
      actorEmail: "admin@example.com",
      targetEmail: "user@example.com",
    });
  });
});
