import { describe, expect, it } from "vitest";

import { isProtectedLabelName } from "./labels";
import { AI_LABEL_NAME, DEFAULT_LABEL_NAME } from "./systemData";

describe("isProtectedLabelName", () => {
  it("blocks the default and AI labels", () => {
    expect(isProtectedLabelName(DEFAULT_LABEL_NAME)).toBe(true);
    expect(isProtectedLabelName(AI_LABEL_NAME)).toBe(true);
    expect(isProtectedLabelName("Get Started")).toBe(true);
  });

  it("allows ordinary user label names", () => {
    expect(isProtectedLabelName("Work")).toBe(false);
    expect(isProtectedLabelName("errands")).toBe(false);
  });
});
