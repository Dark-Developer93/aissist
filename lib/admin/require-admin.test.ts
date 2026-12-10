/* eslint-disable import/no-extraneous-dependencies -- vitest is a test-only import */
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ForbiddenError, UnauthorizedError } from "@/lib/auth-errors";
import { requireAdmin } from "./require-admin";

const getSession = vi.hoisted(() => vi.fn());

vi.mock("next/headers", () => ({
  headers: async () => new Headers(),
}));

vi.mock("@/lib/auth", () => ({
  auth: {
    api: {
      getSession: (...args: unknown[]) => getSession(...args),
    },
  },
}));

describe("requireAdmin", () => {
  beforeEach(() => {
    getSession.mockReset();
  });

  it("rejects signed-out callers", async () => {
    getSession.mockResolvedValue(null);
    await expect(requireAdmin()).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it("rejects non-admin roles", async () => {
    getSession.mockResolvedValue({
      user: { id: "u1", email: "a@b.c", role: "user", banned: false },
    });
    await expect(requireAdmin()).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("rejects banned admins", async () => {
    getSession.mockResolvedValue({
      user: { id: "u1", email: "a@b.c", role: "admin", banned: true },
    });
    await expect(requireAdmin()).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("returns admin users", async () => {
    getSession.mockResolvedValue({
      user: { id: "u1", email: "a@b.c", role: "admin", banned: false },
    });
    await expect(requireAdmin()).resolves.toMatchObject({
      id: "u1",
      role: "admin",
    });
  });
});
