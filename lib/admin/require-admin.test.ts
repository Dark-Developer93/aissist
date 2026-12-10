/* eslint-disable import/no-extraneous-dependencies -- vitest is a test-only import */
/* eslint-disable import/first -- vi.mock must register before importing the module under test */
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ForbiddenError, UnauthorizedError } from "@/lib/auth-errors";

const getSession = vi.hoisted(() => vi.fn());
const selectLimit = vi.hoisted(() => vi.fn());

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

vi.mock("@/db/client", () => ({
  assertRuntimeDatabase: () => undefined,
  getDb: () => ({
    select: () => ({
      from: () => ({
        where: () => ({
          limit: selectLimit,
        }),
      }),
    }),
  }),
}));

import { requireAdmin } from "./require-admin";

describe("requireAdmin", () => {
  beforeEach(() => {
    getSession.mockReset();
    selectLimit.mockReset();
  });

  it("rejects signed-out callers", async () => {
    getSession.mockResolvedValue(null);
    await expect(requireAdmin()).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it("rejects non-admin roles using a fresh DB row", async () => {
    getSession.mockResolvedValue({
      user: { id: "u1", email: "a@b.c", role: "admin", banned: false },
    });
    selectLimit.mockResolvedValue([
      {
        id: "u1",
        email: "a@b.c",
        name: "A",
        role: "user",
        banned: false,
        banExpires: null,
        image: null,
        emailVerified: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);
    await expect(requireAdmin()).rejects.toBeInstanceOf(ForbiddenError);
    expect(getSession).toHaveBeenCalledWith(
      expect.objectContaining({
        query: { disableCookieCache: true },
      }),
    );
  });

  it("rejects banned admins even if the cookie still says admin", async () => {
    getSession.mockResolvedValue({
      user: { id: "u1", email: "a@b.c", role: "admin", banned: false },
    });
    selectLimit.mockResolvedValue([
      {
        id: "u1",
        email: "a@b.c",
        name: "A",
        role: "admin",
        banned: true,
        banExpires: null,
        image: null,
        emailVerified: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);
    await expect(requireAdmin()).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("returns the DB-backed admin user", async () => {
    getSession.mockResolvedValue({
      user: { id: "u1", email: "a@b.c", role: "user", banned: false },
    });
    selectLimit.mockResolvedValue([
      {
        id: "u1",
        email: "a@b.c",
        name: "A",
        role: "admin",
        banned: false,
        banExpires: null,
        image: null,
        emailVerified: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);
    await expect(requireAdmin()).resolves.toMatchObject({
      id: "u1",
      role: "admin",
    });
  });
});
