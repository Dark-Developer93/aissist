import { describe, expect, it } from "vitest";

import type { Doc, Id } from "../_generated/dataModel";
import { getOwnedUserLabel } from "./ownership";
import { isProtectedLabelName } from "./labels";
import { DEFAULT_LABEL_NAME } from "./systemData";

/**
 * Mirrors deleteLabel's guard + reassignment rules without spinning up Convex:
 * only user-owned non-protected labels may be deleted, and tasks move to the
 * default system label instead of being removed.
 */
function planLabelDelete(args: {
  label: Doc<"labels"> | null;
  defaultLabel: Doc<"labels"> | null;
  todos: Doc<"todos">[];
  subTodos: Doc<"subTodos">[];
}) {
  const { label, defaultLabel, todos, subTodos } = args;
  if (!label || label.type !== "user" || isProtectedLabelName(label.name)) {
    return { ok: false as const, reason: "protected-or-missing" };
  }
  if (!defaultLabel || defaultLabel._id === label._id) {
    return { ok: false as const, reason: "no-default" };
  }
  return {
    ok: true as const,
    moveTodoIds: todos
      .filter((todo) => todo.labelId === label._id)
      .map((todo) => todo._id),
    moveSubTodoIds: subTodos
      .filter((sub) => sub.labelId === label._id)
      .map((sub) => sub._id),
    deleteLabelId: label._id,
    targetLabelId: defaultLabel._id,
  };
}

const alice = "users|alice" as Id<"users">;

const label = (
  id: string,
  userId: Id<"users"> | null,
  type: "user" | "system",
  name = id,
) =>
  ({
    _id: `labels|${id}`,
    _creationTime: 0,
    userId,
    name,
    type,
  }) as Doc<"labels">;

const todo = (id: string, labelId: string) =>
  ({
    _id: `todos|${id}`,
    _creationTime: 0,
    userId: alice,
    taskName: id,
    projectId: "projects|work",
    labelId: `labels|${labelId}`,
    dueDate: 0,
    priority: 2,
    isCompleted: false,
  }) as Doc<"todos">;

const subTodo = (id: string, labelId: string) =>
  ({
    _id: `subTodos|${id}`,
    _creationTime: 0,
    userId: alice,
    parentId: "todos|parent",
    taskName: id,
    projectId: "projects|work",
    labelId: `labels|${labelId}`,
    dueDate: 0,
    priority: 2,
    isCompleted: false,
  }) as Doc<"subTodos">;

describe("deleteLabel plan", () => {
  const defaultLabel = label("default", null, "system", DEFAULT_LABEL_NAME);
  const work = label("work", alice, "user", "Work");

  it("refuses system and protected labels", () => {
    expect(
      planLabelDelete({
        label: defaultLabel,
        defaultLabel,
        todos: [],
        subTodos: [],
      }).ok,
    ).toBe(false);
    expect(
      planLabelDelete({
        label: label("ai", alice, "user", DEFAULT_LABEL_NAME),
        defaultLabel,
        todos: [],
        subTodos: [],
      }).ok,
    ).toBe(false);
  });

  it("moves matching todos and subtodos to the default label", () => {
    const plan = planLabelDelete({
      label: work,
      defaultLabel,
      todos: [todo("a", "work"), todo("b", "other")],
      subTodos: [subTodo("s1", "work"), subTodo("s2", "other")],
    });
    expect(plan).toMatchObject({
      ok: true,
      moveTodoIds: ["todos|a"],
      moveSubTodoIds: ["subTodos|s1"],
      deleteLabelId: "labels|work",
      targetLabelId: "labels|default",
    });
  });

  it("requires an owned user label via ownership helper", async () => {
    const ctx = {
      db: {
        get: async (id: string) =>
          id === work._id ? work : id === defaultLabel._id ? defaultLabel : null,
      },
    } as never;
    expect(await getOwnedUserLabel(ctx, work._id as Id<"labels">, alice)).toBe(
      work,
    );
    expect(
      await getOwnedUserLabel(ctx, defaultLabel._id as Id<"labels">, alice),
    ).toBeNull();
  });
});
