import { describe, expect, it } from "vitest";

import type { Doc, Id, TableNames } from "../../_generated/dataModel";
import {
  checkProposal,
  describeProposal,
  isAssignable,
  isOwnedBy,
  loadOwnedTask,
  type OwnershipDb,
} from "./validation";

const alice = "users|alice" as Id<"users">;
const bob = "users|bob" as Id<"users">;

type AnyDoc = Doc<"todos"> | Doc<"subTodos"> | Doc<"projects"> | Doc<"labels">;

/** In-memory stand-in for the two db methods the checks use. Ids look like "table|name". */
function fakeDb(docs: AnyDoc[]): OwnershipDb {
  const byId = new Map<string, AnyDoc>(docs.map((doc) => [doc._id, doc]));
  const db = {
    normalizeId: (table: TableNames, id: string) =>
      id.startsWith(`${table}|`) ? id : null,
    get: async (id: string) => byId.get(id) ?? null,
  };
  return db as unknown as OwnershipDb;
}

const base = {
  _creationTime: 0,
  isCompleted: false,
  priority: 2,
  dueDate: Date.UTC(2026, 11, 14),
};
const project = (
  id: string,
  userId: Id<"users"> | null,
  type: "user" | "system" = "user",
) =>
  ({
    _id: `projects|${id}`,
    _creationTime: 0,
    userId,
    name: id,
    type,
  }) as Doc<"projects">;
const label = (
  id: string,
  userId: Id<"users"> | null,
  type: "user" | "system" = "user",
) =>
  ({
    _id: `labels|${id}`,
    _creationTime: 0,
    userId,
    name: id,
    type,
  }) as Doc<"labels">;
const todo = (
  id: string,
  userId: Id<"users">,
  projectId = "projects|alice-work",
) =>
  ({
    ...base,
    _id: `todos|${id}`,
    userId,
    taskName: `Task ${id}`,
    projectId,
    labelId: "labels|shared",
  }) as Doc<"todos">;
const subTodo = (id: string, userId: Id<"users">, parentId: string) =>
  ({
    ...base,
    _id: `subTodos|${id}`,
    userId,
    parentId,
    taskName: `Sub ${id}`,
    projectId: "projects|alice-work",
    labelId: "labels|shared",
  }) as Doc<"subTodos">;

const db = fakeDb([
  project("alice-work", alice),
  project("bob-secret", bob),
  project("getting-started", null, "system"),
  label("shared", null, "system"),
  label("bob-label", bob),
  todo("a1", alice),
  todo("b1", bob, "projects|bob-secret"),
  subTodo("as1", alice, "todos|a1"),
  subTodo("bs1", bob, "todos|b1"),
]);

describe("ownership helpers", () => {
  it("isOwnedBy only matches the same user", () => {
    expect(isOwnedBy(todo("x", alice), alice)).toBe(true);
    expect(isOwnedBy(todo("x", bob), alice)).toBe(false);
    expect(isOwnedBy(null, alice)).toBe(false);
    expect(isOwnedBy(project("sys", null, "system"), alice)).toBe(false);
  });

  it("isAssignable allows own and shared system rows", () => {
    expect(isAssignable(project("p", alice), alice)).toBe(true);
    expect(isAssignable(project("p", null, "system"), alice)).toBe(true);
    expect(isAssignable(project("p", bob), alice)).toBe(false);
    expect(isAssignable(null, alice)).toBe(false);
  });

  it("loadOwnedTask hides other users' tasks behind the same not-found error", async () => {
    const foreign = await loadOwnedTask(db, alice, "task", "todos|b1");
    const missing = await loadOwnedTask(db, alice, "task", "todos|nope");
    expect(foreign).toEqual(missing);
    expect(foreign.ok).toBe(false);
  });

  it("loadOwnedTask rejects ids from the wrong table", async () => {
    expect((await loadOwnedTask(db, alice, "task", "subTodos|as1")).ok).toBe(
      false,
    );
    expect((await loadOwnedTask(db, alice, "subtask", "subTodos|as1")).ok).toBe(
      true,
    );
  });
});

describe("checkProposal", () => {
  const due = Date.UTC(2026, 11, 20);

  it("lets a user change their own task", async () => {
    const result = await checkProposal(db, alice, {
      action: "update_task",
      target: "task",
      taskId: "todos|a1",
      changes: { priority: 4, dueDate: due },
    });
    expect(result.ok).toBe(true);
  });

  it.each([
    [
      "update",
      {
        action: "update_task",
        target: "task",
        taskId: "todos|b1",
        changes: { priority: 1 },
      },
    ],
    [
      "complete",
      {
        action: "set_completed",
        target: "task",
        taskId: "todos|b1",
        completed: true,
      },
    ],
    ["delete", { action: "delete_task", target: "task", taskId: "todos|b1" }],
    [
      "delete sub-task",
      { action: "delete_task", target: "subtask", taskId: "subTodos|bs1" },
    ],
    [
      "add sub-task",
      {
        action: "create_subtask",
        parentTaskId: "todos|b1",
        title: "x",
        dueDate: due,
        priority: 2,
      },
    ],
  ] as const)("blocks %s on another user's task", async (_label, proposal) => {
    const result = await checkProposal(db, alice, proposal);
    expect(result.ok).toBe(false);
  });

  it("blocks moving a task into someone else's project or label", async () => {
    const intoProject = await checkProposal(db, alice, {
      action: "update_task",
      target: "task",
      taskId: "todos|a1",
      changes: { projectId: "projects|bob-secret" },
    });
    const withLabel = await checkProposal(db, alice, {
      action: "create_task",
      title: "x",
      dueDate: due,
      priority: 2,
      labelId: "labels|bob-label",
    });
    expect(intoProject.ok).toBe(false);
    expect(withLabel.ok).toBe(false);
  });

  it("allows the shared system project", async () => {
    const result = await checkProposal(db, alice, {
      action: "create_task",
      title: "Plan sprint",
      dueDate: due,
      priority: 3,
      projectId: "projects|getting-started",
    });
    expect(result.ok).toBe(true);
  });

  it("re-validates fields even if the client forged the proposal", async () => {
    const results = await Promise.all([
      checkProposal(db, alice, {
        action: "create_task",
        title: "",
        dueDate: due,
        priority: 2,
      }),
      checkProposal(db, alice, {
        action: "create_task",
        title: "x",
        dueDate: due,
        priority: 7,
      }),
      checkProposal(db, alice, {
        action: "create_task",
        title: "x",
        dueDate: Number.NaN,
        priority: 2,
      }),
      checkProposal(db, alice, {
        action: "update_task",
        target: "task",
        taskId: "todos|a1",
        changes: {},
      }),
    ]);
    expect(results.map((r) => r.ok)).toEqual([false, false, false, false]);
  });

  it("keeps sub-tasks in their parent's project", async () => {
    const result = await checkProposal(db, alice, {
      action: "update_task",
      target: "subtask",
      taskId: "subTodos|as1",
      changes: { projectId: "projects|alice-work" },
    });
    expect(result.ok).toBe(false);
  });
});

describe("describeProposal", () => {
  it("shows before and after for updates and flags deletes", async () => {
    const update = await checkProposal(db, alice, {
      action: "update_task",
      target: "task",
      taskId: "todos|a1",
      changes: { priority: 4 },
    });
    if (!update.ok) throw new Error(update.error);
    expect(describeProposal(update.value, -120)).toMatchObject({
      title: "Update task “Task a1”",
      destructive: false,
      details: [{ label: "Priority", before: "Medium", after: "Highest" }],
    });

    const remove = await checkProposal(db, alice, {
      action: "delete_task",
      target: "task",
      taskId: "todos|a1",
    });
    if (!remove.ok) throw new Error(remove.error);
    const card = describeProposal(remove.value, -120, { subtaskCount: 2 });
    expect(card.destructive).toBe(true);
    expect(card.details).toContainEqual({
      label: "Also deletes",
      after: "2 sub-tasks",
    });
  });
});
