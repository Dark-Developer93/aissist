import { describe, expect, it } from "vitest";

import { parseSuggestedItems } from "./suggestParse";

describe("parseSuggestedItems", () => {
  it("reads todos from a fenced JSON block and clamps priority", () => {
    const content = [
      "Here you go:",
      "```json",
      JSON.stringify({
        todos: [
          { taskName: " Ship it ", description: "soon", priority: 9 },
          { taskName: "Skip me", priority: "high" },
          { taskName: "", priority: 1 },
          { taskName: "Keep", priority: 2 },
        ],
      }),
      "```",
    ].join("\n");

    expect(parseSuggestedItems(content)).toEqual([
      { taskName: "Ship it", description: "soon", priority: 4 },
      { taskName: "Skip me", description: undefined, priority: 2 },
      { taskName: "Keep", description: undefined, priority: 2 },
    ]);
  });

  it("returns an empty list when the fence is missing or invalid", () => {
    expect(parseSuggestedItems("no json here")).toEqual([]);
    expect(parseSuggestedItems("```json\n{bad\n```")).toEqual([]);
    expect(
      parseSuggestedItems("```json\n{\"todos\":null}\n```"),
    ).toEqual([]);
  });
});
