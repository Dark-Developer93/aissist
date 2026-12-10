import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AppDb } from "@/db/client";

const mockSelect = vi.fn();
const mockInsert = vi.fn();
const mockUpdate = vi.fn();
const mockDelete = vi.fn();

function makeDb(): AppDb {
  return {
    select: mockSelect,
    insert: mockInsert,
    update: mockUpdate,
    delete: mockDelete,
  } as unknown as AppDb;
}

vi.mock("./ownership", () => ({
  getOwnedTodo: vi.fn(async (_db: unknown, taskId: string, userId: string) =>
    taskId === "todo1" && userId === "u1"
      ? { id: "todo1", userId: "u1" }
      : null,
  ),
  getReadableProject: vi.fn(async () => ({ id: "p1" })),
  getReadableLabel: vi.fn(async () => ({ id: "l1" })),
}));

describe("todos data layer (mocked)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("createTodo inserts a row and returns an id", async () => {
    const values = vi.fn().mockResolvedValue(undefined);
    mockInsert.mockReturnValue({ values });

    const { createTodo } = await import("./todos");
    const id = await createTodo(makeDb(), "u1", {
      taskName: "Ship phase 2",
      priority: 2,
      dueDate: Date.now(),
      projectId: "p1",
      labelId: "l1",
    });

    expect(id).toMatch(/^todo_/);
    expect(mockInsert).toHaveBeenCalled();
    expect(values).toHaveBeenCalled();
  });

  it("deleteTodo returns null when not owned", async () => {
    const { deleteTodo } = await import("./todos");
    const result = await deleteTodo(makeDb(), "u2", "todo1");
    expect(result).toBeNull();
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it("setTodoCompleted updates owned todos", async () => {
    const where = vi.fn().mockResolvedValue(undefined);
    const set = vi.fn().mockReturnValue({ where });
    mockUpdate.mockReturnValue({ set });

    const { setTodoCompleted } = await import("./todos");
    const id = await setTodoCompleted(makeDb(), "u1", "todo1", true);
    expect(id).toBe("todo1");
    expect(set).toHaveBeenCalledWith(
      expect.objectContaining({ isCompleted: true }),
    );
  });
});
