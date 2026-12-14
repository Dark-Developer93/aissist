import {
  withAuthedWorkspace,
  jsonOk,
  jsonError,
  readJsonBody,
} from "@/lib/data/http";
import { assertAiCallAllowed } from "@/lib/data/aiCalls";
import { listProjects } from "@/lib/data/projects";
import { listTodos } from "@/lib/data/todos";
import { trackedGenerateText } from "@/lib/ai/tracking";
import {
  bucketWeeklyTasks,
  summarizeWeek,
  weekRangeLabel,
} from "@/convex/lib/smart/weeklyReview";
import { isValidTzOffset } from "@/convex/lib/dates";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return withAuthedWorkspace(request, async (db, access) => {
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
      listTodos(db, access),
      listProjects(db, access),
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

    let narrative =
      "Here's a look at your week based on completed and slipped tasks.";
    let suggestions: string[] = [];
    if (body.useAi !== false) {
      try {
        // Rate limit + monthly quota, same best-effort fallback as a
        // Gemini outage: the deterministic review still returns, just
        // without the AI-written summary/suggestions.
        await assertAiCallAllowed(db, access.userId, { orgId: access.orgId });
        const { text } = await trackedGenerateText(
          db,
          {
            userId: access.userId,
            feature: "weekly_review",
            orgId: access.orgId,
          },
          {
            contents: [
              "You help with a weekly task review.",
              "Reply with JSON only:",
              '{ "summary": "2-3 sentences", "suggestions": ["next week idea", ...] }',
              "Max 4 suggestions. Be specific and kind. No markdown.",
              `Stats: ${JSON.stringify(stats)}`,
            ].join("\n"),
          },
        );
        const match = text.match(/\{[\s\S]*\}/);
        if (match) {
          const parsed = JSON.parse(match[0]) as {
            summary?: unknown;
            suggestions?: unknown;
          };
          if (typeof parsed.summary === "string" && parsed.summary.trim()) {
            narrative = parsed.summary.trim();
          }
          if (Array.isArray(parsed.suggestions)) {
            suggestions = parsed.suggestions
              .filter((s): s is string => typeof s === "string")
              .map((s) => s.trim())
              .filter(Boolean)
              .slice(0, 4);
          }
        }
      } catch (error) {
        console.error("weekly-review AI failed", error);
      }
    }

    if (suggestions.length === 0) {
      if (stats.slippedCount > 0) {
        suggestions.push("Reschedule or break down the slipped tasks.");
      }
      suggestions.push("Pick one high-priority open task for Monday.");
    }

    return jsonOk({
      range: weekRangeLabel(buckets, body.tzOffsetMinutes),
      stats,
      completed: buckets.completed.slice(0, 10).map((t) => ({
        id: t.id,
        title: t.title,
        projectName: t.projectName,
      })),
      slipped: buckets.slipped.slice(0, 10).map((t) => ({
        id: t.id,
        title: t.title,
        dueDate: t.dueDate,
        projectName: t.projectName,
      })),
      narrative,
      suggestions,
    });
  });
}
