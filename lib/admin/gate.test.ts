/* eslint-disable import/no-extraneous-dependencies -- vitest is a test-only import */
/* eslint-disable import/first -- vi.mock must register before importing the module under test */
import { beforeEach, describe, expect, it, vi } from "vitest";

const notFound = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
);
const redirect = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error("NEXT_REDIRECT");
  }),
);

vi.mock("next/navigation", () => ({
  notFound: () => notFound(),
  redirect: () => redirect(),
}));

import { ForbiddenError, UnauthorizedError } from "@/lib/auth-errors";
import { classifyAdminGateError, handleAdminGateError } from "./gate";

describe("admin gate", () => {
  beforeEach(() => {
    notFound.mockClear();
    redirect.mockClear();
  });

  it("maps non-admins to forbidden (layout renders 404)", () => {
    expect(classifyAdminGateError(new ForbiddenError("Admin only"))).toBe(
      "forbidden",
    );
  });

  it("maps signed-out callers to unauthorized (redirect to login)", () => {
    expect(classifyAdminGateError(new UnauthorizedError())).toBe(
      "unauthorized",
    );
  });

  it("calls notFound() for ForbiddenError so /admin returns 404 to non-admins", () => {
    expect(() =>
      handleAdminGateError(new ForbiddenError("Admin only")),
    ).toThrow(/NEXT_NOT_FOUND/);
    expect(notFound).toHaveBeenCalledOnce();
    expect(redirect).not.toHaveBeenCalled();
  });
});
