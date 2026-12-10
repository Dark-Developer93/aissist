import { describe, expect, it } from "vitest";

import {
  DUPLICATE_SCORE,
  duplicateSeverity,
  filterDuplicateHits,
  strongestDuplicate,
} from "./duplicates";

describe("duplicates", () => {
  it("classifies scores", () => {
    expect(duplicateSeverity(0.9)).toBe("likely");
    expect(duplicateSeverity(DUPLICATE_SCORE)).toBe("likely");
    expect(duplicateSeverity(0.75)).toBe("similar");
    expect(duplicateSeverity(0.5)).toBe("none");
  });

  it("filters completed and weak hits", () => {
    const hits = filterDuplicateHits([
      { id: "1", title: "Call Sam", score: 0.91, isCompleted: false },
      { id: "2", title: "Call Sam old", score: 0.95, isCompleted: true },
      { id: "3", title: "Email Sam", score: 0.5, isCompleted: false },
      { id: "4", title: "Call Samantha", score: 0.74, isCompleted: false },
    ]);
    expect(hits.map((h) => h.id)).toEqual(["1", "4"]);
  });

  it("returns the strongest open duplicate", () => {
    expect(
      strongestDuplicate([
        { id: "a", title: "x", score: 0.8, isCompleted: false },
        { id: "b", title: "y", score: 0.9, isCompleted: false },
      ])?.id,
    ).toBe("b");
    expect(strongestDuplicate([])).toBeNull();
  });
});
