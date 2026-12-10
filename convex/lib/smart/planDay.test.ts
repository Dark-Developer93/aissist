import { describe, expect, it } from "vitest";

import { applyModelOrder, buildDayPlan, scoreForPlan } from "./planDay";

const NOW = Date.UTC(2026, 11, 10, 12, 0);
const TZ = 0; // UTC
const todayStart = Date.UTC(2026, 11, 10);
const yesterday = Date.UTC(2026, 11, 9);
const tomorrow = Date.UTC(2026, 11, 11);

describe("planDay", () => {
  it("scores overdue highest-priority tasks first", () => {
    const overdueHigh = scoreForPlan(
      {
        id: "1",
        title: "Pay rent",
        dueDate: yesterday,
        priority: 4,
        isCompleted: false,
      },
      NOW,
      TZ,
    );
    const todayLow = scoreForPlan(
      {
        id: "2",
        title: "Stretch",
        dueDate: todayStart,
        priority: 1,
        isCompleted: false,
      },
      NOW,
      TZ,
    );
    expect(overdueHigh.score).toBeGreaterThan(todayLow.score);
    expect(overdueHigh.reason.toLowerCase()).toContain("overdue");
  });

  it("builds a capped ordered plan and skips completed", () => {
    const plan = buildDayPlan(
      [
        {
          id: "a",
          title: "Done",
          dueDate: yesterday,
          priority: 4,
          isCompleted: true,
        },
        {
          id: "b",
          title: "Overdue",
          dueDate: yesterday,
          priority: 3,
          isCompleted: false,
        },
        {
          id: "c",
          title: "Today",
          dueDate: todayStart,
          priority: 2,
          isCompleted: false,
        },
        {
          id: "d",
          title: "Later",
          dueDate: tomorrow,
          priority: 4,
          isCompleted: false,
        },
      ],
      NOW,
      TZ,
      2,
    );
    expect(plan.skippedCompleted).toBe(1);
    expect(plan.items).toHaveLength(2);
    expect(plan.items[0].id).toBe("b");
    expect(plan.summary).toContain("2");
  });

  it("applies a model order without dropping items", () => {
    const baseline = buildDayPlan(
      [
        {
          id: "a",
          title: "A",
          dueDate: todayStart,
          priority: 4,
          isCompleted: false,
        },
        {
          id: "b",
          title: "B",
          dueDate: todayStart,
          priority: 3,
          isCompleted: false,
        },
      ],
      NOW,
      TZ,
    );
    const reordered = applyModelOrder(baseline, ["b", "a", "missing"]);
    expect(reordered.items.map((i) => i.id)).toEqual(["b", "a"]);
  });
});
