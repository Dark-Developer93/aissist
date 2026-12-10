/* eslint-disable import/no-extraneous-dependencies -- vitest is a test-only import */
import { describe, expect, it } from "vitest";

import { UnauthorizedError } from "./auth-errors";

describe("auth errors", () => {
  it("exposes a typed unauthorized error", () => {
    const error = new UnauthorizedError();
    expect(error.code).toBe("unauthorized");
    expect(error.message).toMatch(/signed in/i);
  });
});
