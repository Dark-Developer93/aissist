import { describe, expect, it } from "vitest";

import { suggestMetaFromSimilar } from "./suggestMeta";

describe("suggestMetaFromSimilar", () => {
  it("returns nulls when nothing is similar enough", () => {
    expect(
      suggestMetaFromSimilar([
        {
          id: "1",
          score: 0.4,
          projectId: "p",
          labelId: "l",
          priority: 2,
          isCompleted: false,
        },
      ]),
    ).toEqual({
      projectId: null,
      labelId: null,
      priority: null,
      support: 0,
      topScore: 0,
    });
  });

  it("votes the majority project/label/priority", () => {
    const result = suggestMetaFromSimilar([
      {
        id: "1",
        score: 0.9,
        projectId: "work",
        labelId: "a",
        priority: 4,
        isCompleted: true,
      },
      {
        id: "2",
        score: 0.85,
        projectId: "work",
        labelId: "b",
        priority: 4,
        isCompleted: false,
      },
      {
        id: "3",
        score: 0.7,
        projectId: "home",
        labelId: "a",
        priority: 2,
        isCompleted: false,
      },
    ]);
    expect(result.projectId).toBe("work");
    expect(result.labelId).toBe("a");
    expect(result.priority).toBe(4);
    expect(result.support).toBe(3);
    expect(result.topScore).toBe(0.9);
  });
});
