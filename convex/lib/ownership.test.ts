import { describe, expect, it } from "vitest";

import type { Doc, Id } from "../_generated/dataModel";
import {
  getOwnedSubTodo,
  getOwnedTodo,
  getOwnedUserLabel,
  getOwnedUserPreferences,
  getOwnedUserProject,
  getReadableLabel,
  getReadableProject,
  isAssignable,
  isOwnedBy,
} from "./ownership";

const alice = "users|alice" as Id<"users">;
const bob = "users|bob" as Id<"users">;

type AnyDoc =
  | Doc<"todos">
  | Doc<"subTodos">
  | Doc<"projects">
  | Doc<"labels">;

function fakeCtx(docs: AnyDoc[]) {
  const byId = new Map<string, AnyDoc>(docs.map((doc) => [doc._id, doc]));
  return {
    db: {
      get: async (id: string) => byId.get(id) ?? null,
    },
  };
}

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

const todo = (id: string, userId: Id<"users">) =>
  ({
    _id: `todos|${id}`,
    _creationTime: 0,
    userId,
    taskName: id,
    projectId: "projects|work",
    labelId: "labels|shared",
    dueDate: 0,
    priority: 2,
    isCompleted: false,
  }) as Doc<"todos">;

const subTodo = (id: string, userId: Id<"users">) =>
  ({
    _id: `subTodos|${id}`,
    _creationTime: 0,
    userId,
    parentId: "todos|parent",
    taskName: id,
    projectId: "projects|work",
    labelId: "labels|shared",
    dueDate: 0,
    priority: 2,
    isCompleted: false,
  }) as Doc<"subTodos">;

describe("isOwnedBy / isAssignable", () => {
  it("requires a matching non-null userId", () => {
    expect(isOwnedBy(todo("a", alice), alice)).toBe(true);
    expect(isOwnedBy(todo("a", alice), bob)).toBe(false);
    expect(isOwnedBy(null, alice)).toBe(false);
    expect(isOwnedBy(project("sys", null, "system"), alice)).toBe(false);
  });

  it("treats system projects and labels as assignable to any user", () => {
    expect(isAssignable(project("sys", null, "system"), alice)).toBe(true);
    expect(isAssignable(label("sys", null, "system"), bob)).toBe(true);
    expect(isAssignable(project("bob", bob, "user"), alice)).toBe(false);
    expect(isAssignable(project("alice", alice, "user"), alice)).toBe(true);
  });
});

describe("readable and owned loaders", () => {
  const docs = [
    project("alice", alice, "user"),
    project("bob", bob, "user"),
    project("shared", null, "system"),
    label("alice", alice, "user"),
    label("bob", bob, "user"),
    label("shared", null, "system"),
    todo("alice", alice),
    todo("bob", bob),
    subTodo("alice", alice),
    subTodo("bob", bob),
  ];
  const ctx = fakeCtx(docs) as never;

  it("returns owned todos and subtodos only", async () => {
    expect(
      await getOwnedTodo(ctx, "todos|alice" as Id<"todos">, alice),
    ).toMatchObject({ taskName: "alice" });
    expect(
      await getOwnedTodo(ctx, "todos|bob" as Id<"todos">, alice),
    ).toBeNull();
    expect(
      await getOwnedSubTodo(ctx, "subTodos|bob" as Id<"subTodos">, alice),
    ).toBeNull();
    expect(
      await getOwnedSubTodo(ctx, "subTodos|alice" as Id<"subTodos">, alice),
    ).toMatchObject({ taskName: "alice" });
  });

  it("lets callers read own and system projects/labels, not others", async () => {
    expect(
      await getReadableProject(ctx, "projects|alice" as Id<"projects">, alice),
    ).toMatchObject({ name: "alice" });
    expect(
      await getReadableProject(ctx, "projects|shared" as Id<"projects">, alice),
    ).toMatchObject({ type: "system" });
    expect(
      await getReadableProject(ctx, "projects|bob" as Id<"projects">, alice),
    ).toBeNull();
    expect(
      await getReadableLabel(ctx, "labels|bob" as Id<"labels">, alice),
    ).toBeNull();
    expect(
      await getReadableLabel(ctx, "labels|shared" as Id<"labels">, alice),
    ).toMatchObject({ type: "system" });
  });

  it("only deletes user-owned projects, never system ones", async () => {
    expect(
      await getOwnedUserProject(
        ctx,
        "projects|alice" as Id<"projects">,
        alice,
      ),
    ).toMatchObject({ type: "user" });
    expect(
      await getOwnedUserProject(
        ctx,
        "projects|shared" as Id<"projects">,
        alice,
      ),
    ).toBeNull();
    expect(
      await getOwnedUserProject(ctx, "projects|bob" as Id<"projects">, alice),
    ).toBeNull();
  });

  it("only renames or deletes user-owned labels, never system ones", async () => {
    expect(
      await getOwnedUserLabel(ctx, "labels|alice" as Id<"labels">, alice),
    ).toMatchObject({ type: "user" });
    expect(
      await getOwnedUserLabel(ctx, "labels|shared" as Id<"labels">, alice),
    ).toBeNull();
    expect(
      await getOwnedUserLabel(ctx, "labels|bob" as Id<"labels">, alice),
    ).toBeNull();
  });
});

describe("another user's ids are rejected", () => {
  const docs = [
    project("alice", alice, "user"),
    project("bob", bob, "user"),
    label("alice", alice, "user"),
    label("bob", bob, "user"),
    todo("alice", alice),
    todo("bob", bob),
    subTodo("alice", alice),
    subTodo("bob", bob),
  ];
  const ctx = fakeCtx(docs) as never;

  it("blocks todo / subtodo / project / label access across users", async () => {
    // Simulates the ownership gate used by check/update/delete mutations
    // and by getProjectByProjectId / getLabelByLabelId.
    expect(
      await getOwnedTodo(ctx, "todos|bob" as Id<"todos">, alice),
    ).toBeNull();
    expect(
      await getOwnedSubTodo(ctx, "subTodos|bob" as Id<"subTodos">, alice),
    ).toBeNull();
    expect(
      await getOwnedUserProject(ctx, "projects|bob" as Id<"projects">, alice),
    ).toBeNull();
    expect(
      await getReadableProject(ctx, "projects|bob" as Id<"projects">, alice),
    ).toBeNull();
    expect(
      await getReadableLabel(ctx, "labels|bob" as Id<"labels">, alice),
    ).toBeNull();
  });

  it("still allows alice to touch her own rows", async () => {
    expect(
      await getOwnedTodo(ctx, "todos|alice" as Id<"todos">, alice),
    ).not.toBeNull();
    expect(
      await getOwnedSubTodo(ctx, "subTodos|alice" as Id<"subTodos">, alice),
    ).not.toBeNull();
    expect(
      await getOwnedUserProject(
        ctx,
        "projects|alice" as Id<"projects">,
        alice,
      ),
    ).not.toBeNull();
    expect(
      await getReadableLabel(ctx, "labels|alice" as Id<"labels">, alice),
    ).not.toBeNull();
  });
});

describe("getOwnedUserPreferences", () => {
  it("returns the preferences row for the given user only", async () => {
    const alicePrefs = {
      _id: "userPreferences|alice",
      _creationTime: 0,
      userId: alice,
      theme: "dark" as const,
      weekStartDay: 1,
      timeZone: "UTC",
      defaultLandingPage: "today" as const,
      autoSuggestOnNewTasks: true,
      duplicateDetection: false,
    } as Doc<"userPreferences">;

    const prefsCtx = {
      db: {
        query: () => ({
          withIndex: (
            _name: string,
            build: (q: {
              eq: (field: string, value: Id<"users">) => Id<"users">;
            }) => Id<"users">,
          ) => {
            const userId = build({ eq: (_f, v) => v });
            return {
              unique: async () =>
                userId === alicePrefs.userId ? alicePrefs : null,
            };
          },
        }),
      },
    } as never;

    expect(await getOwnedUserPreferences(prefsCtx, alice)).toMatchObject({
      theme: "dark",
      userId: alice,
    });
    expect(await getOwnedUserPreferences(prefsCtx, bob)).toBeNull();
  });
});
