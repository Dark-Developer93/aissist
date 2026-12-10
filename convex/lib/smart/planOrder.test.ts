import { describe, expect, it } from "vitest";

import { compareByPlanOrder, sortByPlanOrder } from "./planOrder";

describe("planOrder", () => {
  it("orders by planOrder before unplanned tasks", () => {
    const sorted = sortByPlanOrder([
      { id: "c", dueDate: 1, planOrder: undefined },
      { id: "b", dueDate: 10, planOrder: 1 },
      { id: "a", dueDate: 20, planOrder: 0 },
      { id: "d", dueDate: 5 },
    ]);
    expect(sorted.map((t) => t.id)).toEqual(["a", "b", "c", "d"]);
  });

  it("falls back to dueDate when planOrder is unset", () => {
    expect(
      compareByPlanOrder({ dueDate: 2 }, { dueDate: 1 }),
    ).toBeGreaterThan(0);
  });
});
