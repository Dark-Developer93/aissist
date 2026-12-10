import { describe, expect, it } from "vitest";

import { isoDateToDueDate } from "../dates";
import {
  parseToolCall,
  TOOL_DECLARATIONS,
  READ_TOOLS,
  WRITE_TOOLS,
} from "./tools";

const CAIRO = -120;

describe("parseToolCall", () => {
  it("rejects tools the model invents", () => {
    expect(parseToolCall("drop_database", {}, CAIRO)).toEqual({
      ok: false,
      error: 'Unknown tool "drop_database"',
    });
  });

  it("declares exactly the tools it can parse", () => {
    expect(TOOL_DECLARATIONS.map((tool) => tool.name).sort()).toEqual(
      [...READ_TOOLS, ...WRITE_TOOLS].sort(),
    );
  });

  it("classifies read tools and fills defaults", () => {
    expect(parseToolCall("list_tasks", {}, CAIRO)).toEqual({
      ok: true,
      kind: "read",
      call: { tool: "list_tasks", scope: "open", limit: 25 },
    });
    expect(parseToolCall("list_projects", undefined, CAIRO)).toMatchObject({
      ok: true,
      kind: "read",
    });
  });

  it("turns write tools into proposals, never into reads", () => {
    const parsed = parseToolCall(
      "create_task",
      { title: "  Send invoice  ", dueDate: "2026-12-14", priority: 3 },
      CAIRO,
    );
    expect(parsed).toEqual({
      ok: true,
      kind: "write",
      proposal: {
        action: "create_task",
        title: "Send invoice",
        description: undefined,
        dueDate: isoDateToDueDate("2026-12-14", CAIRO),
        priority: 3,
        projectId: undefined,
        labelId: undefined,
      },
    });
  });

  it("maps complete_task to set_completed and defaults to done", () => {
    expect(parseToolCall("complete_task", { taskId: "abc" }, CAIRO)).toEqual({
      ok: true,
      kind: "write",
      proposal: {
        action: "set_completed",
        target: "task",
        taskId: "abc",
        completed: true,
      },
    });
  });

  it.each([
    [
      "priority out of range",
      "create_task",
      { title: "x", dueDate: "2026-12-14", priority: 9 },
    ],
    [
      "fractional priority",
      "create_task",
      { title: "x", dueDate: "2026-12-14", priority: 2.5 },
    ],
    ["empty title", "create_task", { title: "   ", dueDate: "2026-12-14" }],
    ["impossible date", "create_task", { title: "x", dueDate: "2026-02-30" }],
    ["wrong date format", "create_task", { title: "x", dueDate: "14/12/2026" }],
    ["unknown field", "delete_task", { taskId: "abc", cascade: "everything" }],
    ["missing id", "delete_task", {}],
    ["bad target", "delete_task", { taskId: "abc", target: "project" }],
    ["no-op update", "update_task", { taskId: "abc" }],
    ["huge title", "update_task", { taskId: "abc", title: "x".repeat(201) }],
  ])("rejects %s", (_label, name, args) => {
    expect(parseToolCall(name, args, CAIRO).ok).toBe(false);
  });

  it("converts update due dates to the user's local midnight", () => {
    const parsed = parseToolCall(
      "update_task",
      { taskId: "abc", target: "subtask", dueDate: "2026-12-15", priority: 4 },
      CAIRO,
    );
    expect(parsed).toEqual({
      ok: true,
      kind: "write",
      proposal: {
        action: "update_task",
        target: "subtask",
        taskId: "abc",
        changes: {
          dueDate: Date.UTC(2026, 11, 15) - 2 * 60 * 60 * 1000,
          priority: 4,
        },
      },
    });
  });
});
