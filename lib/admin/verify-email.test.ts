/* eslint-disable import/no-extraneous-dependencies -- vitest is a test-only import */
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AppDb } from "@/db/client";

const writeAuditLog = vi.fn();
vi.mock("@/lib/admin/audit", () => ({ writeAuditLog }));

const { verifyUserEmail } = await import("./users");

function makeDb(target: Record<string, unknown> | undefined) {
  const set = vi.fn(() => ({ where: vi.fn().mockResolvedValue(undefined) }));
  const update = vi.fn(() => ({ set }));
  const db = {
    select: () => ({
      from: () => ({
        where: () => ({ limit: async () => (target ? [target] : []) }),
      }),
    }),
    update,
  } as unknown as AppDb;
  return { db, update, set };
}

const actor = { actorUserId: "admin1", actorEmail: "admin@example.com" };

describe("verifyUserEmail", () => {
  beforeEach(() => writeAuditLog.mockReset());

  it("marks an unverified user verified and writes an audit entry", async () => {
    const { db, set } = makeDb({
      id: "u1",
      email: "user@example.com",
      emailVerified: false,
    });

    const result = await verifyUserEmail(db, { ...actor, targetUserId: "u1" });

    expect(result).toEqual({ id: "u1", emailVerified: true, changed: true });
    expect(set).toHaveBeenCalledWith(
      expect.objectContaining({ emailVerified: true }),
    );
    expect(writeAuditLog).toHaveBeenCalledWith(
      db,
      expect.objectContaining({
        action: "verify_email",
        targetUserId: "u1",
        targetEmail: "user@example.com",
      }),
    );
  });

  it("leaves an already verified user alone", async () => {
    const { db, update } = makeDb({
      id: "u2",
      email: "ok@example.com",
      emailVerified: true,
    });

    const result = await verifyUserEmail(db, { ...actor, targetUserId: "u2" });

    expect(result.changed).toBe(false);
    expect(update).not.toHaveBeenCalled();
    expect(writeAuditLog).not.toHaveBeenCalled();
  });

  it("returns not_found for a missing user", async () => {
    const { db } = makeDb(undefined);
    await expect(
      verifyUserEmail(db, { ...actor, targetUserId: "missing" }),
    ).rejects.toMatchObject({ code: "not_found" });
  });
});
