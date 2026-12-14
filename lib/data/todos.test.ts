import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AppDb } from "@/db/client";
import type { AccessContext } from "./access";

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

const personal: AccessContext = {
  userId: "u1",
  orgId: null,
  role: null,
  orgName: null,
  orgPlan: null,
  orgSeats: null,
  orgAiCap: null,
  memberAiCap: null,
};

const outsider: AccessContext = {
  ...personal,
  userId: "u2",
};

vi.mock("./ownership", () => ({
  getAccessibleTodo: vi.fn(
    async (_db: unknown, taskId: string, access: AccessContext) =>
      taskId === "todo1" && access.userId === "u1"
        ? { id: "todo1", userId: "u1", orgId: null }
        : null,
  ),
  getAccessibleProject: vi.fn(async () => ({ id: "p1" })),
  getAccessibleLabel: vi.fn(async () => ({ id: "l1" })),
}));

vi.mock("./lifecycle", () => ({
  deleteOwnedSubTodosForParent: vi.fn(async () => 0),
}));

describe("todos data layer (mocked)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("createTodo inserts a row and returns an id", async () => {
    const values = vi.fn().mockResolvedValue(undefined);
    mockInsert.mockReturnValue({ values });

    const { createTodo } = await import("./todos");
    const id = await createTodo(makeDb(), personal, {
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

  it("deleteTodo returns null when not accessible", async () => {
    const { deleteTodo } = await import("./todos");
    const result = await deleteTodo(makeDb(), outsider, "todo1");
    expect(result).toBeNull();
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it("setTodoCompleted updates accessible todos", async () => {
    const where = vi.fn().mockResolvedValue(undefined);
    const set = vi.fn().mockReturnValue({ where });
    mockUpdate.mockReturnValue({ set });

    const { setTodoCompleted } = await import("./todos");
    const id = await setTodoCompleted(makeDb(), personal, "todo1", true);
    expect(id).toBe("todo1");
    expect(set).toHaveBeenCalledWith(
      expect.objectContaining({ isCompleted: true }),
    );
  });
});
