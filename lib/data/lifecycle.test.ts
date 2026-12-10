import { describe, expect, it, vi } from "vitest";

import type { AppDb } from "@/db/client";

const mockSelect = vi.fn();
const mockDelete = vi.fn();

function makeDb(): AppDb {
  return {
    select: mockSelect,
    delete: mockDelete,
  } as unknown as AppDb;
}

describe("lifecycle cascade deletes", () => {
  it("deletes only returned owned sub-todos for a parent", async () => {
    const where = vi.fn().mockResolvedValue(undefined);
    mockDelete.mockReturnValue({ where });
    mockSelect.mockReturnValue({
      from: () => ({
        where: async () => [{ id: "s1" }, { id: "s2" }],
      }),
    });

    const { deleteOwnedSubTodosForParent } = await import("./lifecycle");
    const count = await deleteOwnedSubTodosForParent(makeDb(), "t1", "u1");
    expect(count).toBe(2);
    expect(mockDelete).toHaveBeenCalledTimes(2);
  });
});
