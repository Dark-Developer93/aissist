import { describe, expect, it } from "vitest";

import {
  bucketWeeklyTasks,
  summarizeWeek,
  weekRangeLabel,
  weekWindow,
} from "./weeklyReview";

const NOW = Date.UTC(2026, 11, 10, 15, 0); // Dec 10
const TZ = 0;

describe("weeklyReview", () => {
  it("windows the last 7 local days", () => {
    const { start, end } = weekWindow(NOW, TZ);
    expect(start).toBe(Date.UTC(2026, 11, 4));
    expect(end).toBe(Date.UTC(2026, 11, 11));
  });

  it("buckets completed, slipped and created tasks", () => {
    const buckets = bucketWeeklyTasks(
      [
        {
          id: "1",
          title: "Done",
          dueDate: Date.UTC(2026, 11, 8),
          priority: 3,
          isCompleted: true,
          createdAt: Date.UTC(2026, 11, 7),
        },
        {
          id: "2",
          title: "Slipped",
          dueDate: Date.UTC(2026, 11, 5),
          priority: 4,
          isCompleted: false,
          createdAt: Date.UTC(2026, 10, 1),
        },
        {
          id: "3",
          title: "Future",
          dueDate: Date.UTC(2026, 11, 20),
          priority: 2,
          isCompleted: false,
          createdAt: Date.UTC(2026, 11, 9),
        },
      ],
      NOW,
      TZ,
    );
    expect(buckets.completed.map((t) => t.id)).toEqual(["1"]);
    expect(buckets.slipped.map((t) => t.id)).toEqual(["2"]);
    expect(buckets.createdThisWeek.map((t) => t.id).sort()).toEqual([
      "1",
      "3",
    ]);
    const stats = summarizeWeek(buckets);
    expect(stats.completedCount).toBe(1);
    expect(stats.slippedCount).toBe(1);
    expect(stats.completionRate).toBe(0.5);
    expect(weekRangeLabel(buckets, TZ)).toBe("2026-12-04 → 2026-12-10");
  });
});
