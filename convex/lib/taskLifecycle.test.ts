import { describe, expect, it } from "vitest";

import type { Doc, Id } from "../_generated/dataModel";
import {
  deleteOwnedSubTodosForParent,
  deleteOwnedSubTodosForProject,
} from "./taskLifecycle";

const alice = "users|alice" as Id<"users">;
const bob = "users|bob" as Id<"users">;

type Sub = Doc<"subTodos">;

function makeSub(
  id: string,
  userId: Id<"users">,
  parentId: string,
  projectId = "projects|work",
): Sub {
  return {
    _id: `subTodos|${id}`,
    _creationTime: 0,
    userId,
    parentId: parentId as Id<"todos">,
    projectId: projectId as Id<"projects">,
    labelId: "labels|shared" as Id<"labels">,
    taskName: id,
    dueDate: 0,
    priority: 2,
    isCompleted: false,
  } as Sub;
}

function fakeMutationCtx(subs: Sub[]) {
  const rows = [...subs];
  return {
    db: {
      query: (_table: string) => ({
        filter: () => ({
          collect: async () => [...rows],
        }),
      }),
      delete: async (id: string) => {
        const index = rows.findIndex((row) => row._id === id);
        if (index >= 0) rows.splice(index, 1);
      },
    },
    deletedIds: () => rows.map((row) => row._id),
    remaining: () => rows,
  };
}

describe("cascade deletes", () => {
  it("deletes only the caller's sub-todos under a parent", async () => {
    const ctx = fakeMutationCtx([
      makeSub("alice-a", alice, "todos|parent"),
      makeSub("alice-b", alice, "todos|parent"),
      makeSub("bob", bob, "todos|parent"),
    ]);

    const deleted = await deleteOwnedSubTodosForParent(
      ctx as never,
      "todos|parent" as Id<"todos">,
      alice,
    );

    expect(deleted).toBe(2);
    expect(ctx.remaining().map((row) => row._id)).toEqual(["subTodos|bob"]);
  });

  it("rejects another user's project sub-todos when wiping a project", async () => {
    const ctx = fakeMutationCtx([
      makeSub("alice", alice, "todos|a", "projects|shared"),
      makeSub("bob", bob, "todos|b", "projects|shared"),
    ]);

    const deleted = await deleteOwnedSubTodosForProject(
      ctx as never,
      "projects|shared" as Id<"projects">,
      alice,
    );

    expect(deleted).toBe(1);
    expect(ctx.remaining().map((row) => row._id)).toEqual(["subTodos|bob"]);
  });
});
