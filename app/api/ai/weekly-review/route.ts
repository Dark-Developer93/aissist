import { withAuthedDb, jsonOk, jsonError, readJsonBody } from "@/lib/data/http";
import { assertNotRateLimited } from "@/lib/data/aiCalls";
import { listProjects } from "@/lib/data/projects";
import { listTodos } from "@/lib/data/todos";
import { trackedGenerateText } from "@/lib/ai/tracking";
import {
  bucketWeeklyTasks,
  summarizeWeek,
} from "@/convex/lib/smart/weeklyReview";
import { isValidTzOffset } from "@/convex/lib/dates";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return withAuthedDb(request, async (db, userId) => {
    const body = await readJsonBody<{
      tzOffsetMinutes?: number;
      useAi?: boolean;
    }>(request);

    if (
      body.tzOffsetMinutes === undefined ||
      !isValidTzOffset(body.tzOffsetMinutes)
    ) {
      return jsonError("Invalid timezone offset", 400);
    }

    const [todos, projects] = await Promise.all([
      listTodos(db, userId),
      listProjects(db, userId),
    ]);
    const projectNames = new Map(projects.map((p) => [p._id, p.name]));
    const reviewTasks = todos.map((t) => ({
      id: t._id,
      title: t.taskName,
      dueDate: t.dueDate,
      priority: t.priority,
      isCompleted: t.isCompleted,
      createdAt: t._creationTime,
      projectName: projectNames.get(t.projectId),
    }));

    const buckets = bucketWeeklyTasks(
      reviewTasks,
      Date.now(),
      body.tzOffsetMinutes,
    );
    const stats = summarizeWeek(buckets);

    let narrative: string | null = null;
    if (body.useAi !== false) {
      await assertNotRateLimited(db, userId);
      try {
        const { text } = await trackedGenerateText(
          db,
          { userId, feature: "weekly_review" },
          {
            contents: `Write a short weekly review (3-5 sentences) from this JSON:\n${JSON.stringify(stats)}`,
          },
        );
        narrative = text.trim();
      } catch (error) {
        console.error("weekly-review AI failed", error);
      }
    }

    return jsonOk({ buckets, stats, narrative });
  });
}
