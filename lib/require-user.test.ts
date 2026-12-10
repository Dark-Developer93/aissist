/* eslint-disable import/no-extraneous-dependencies -- vitest is a test-only import */
/* eslint-disable import/first -- vi.mock must register before importing the module under test */
import { beforeEach, describe, expect, it, vi } from "vitest";

import { UnauthorizedError } from "./auth-errors";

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

import { requireUser } from "./require-user";

describe("requireUser", () => {
  beforeEach(() => {
    getSession.mockReset();
  });

  it("exposes a typed unauthorized error", () => {
    const error = new UnauthorizedError();
    expect(error.code).toBe("unauthorized");
    expect(error.message).toMatch(/signed in/i);
  });

  it("rejects signed-out callers", async () => {
    getSession.mockResolvedValue(null);
    await expect(requireUser()).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it("rejects banned users even when a session cookie is still present", async () => {
    getSession.mockResolvedValue({
      user: {
        id: "u1",
        email: "banned@example.com",
        banned: true,
        banExpires: null,
      },
    });
    await expect(requireUser()).rejects.toBeInstanceOf(UnauthorizedError);
    expect(getSession).toHaveBeenCalledWith(
      expect.objectContaining({
        query: { disableCookieCache: true },
      }),
    );
  });

  it("allows users whose ban has expired", async () => {
    getSession.mockResolvedValue({
      user: {
        id: "u1",
        email: "ok@example.com",
        banned: true,
        banExpires: new Date("2000-01-01T00:00:00.000Z"),
      },
    });
    await expect(requireUser()).resolves.toMatchObject({ id: "u1" });
  });
});
