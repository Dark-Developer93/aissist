import { withAuthedDb, jsonOk, jsonError, readJsonBody } from "@/lib/data/http";
import { assertNotRateLimited } from "@/lib/data/aiCalls";
import { listIncompleteTodosByProjectId, listTodos } from "@/lib/data/todos";
import { listIncompleteSubTodos } from "@/lib/data/subTodos";
import { trackedGenerateText } from "@/lib/ai/tracking";
import { parseSuggestedItems } from "@/convex/lib/suggestParse";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return withAuthedDb(request, async (db, userId) => {
    const body = await readJsonBody<{
      mode?: "tasks" | "subtasks";
      projectId?: string;
      parentId?: string;
      context?: string;
    }>(request);

    await assertNotRateLimited(db, userId);

    if (body.mode === "subtasks") {
      if (!body.parentId) return jsonError("parentId required", 400);
      const existing = await listIncompleteSubTodos(db, userId, body.parentId);
      const { text } = await trackedGenerateText(
        db,
        { userId, feature: "suggest_subtasks" },
        {
          contents: `Suggest missing subtasks. Reply with a markdown JSON fence:\n\`\`\`json\n{"todos":[{"taskName":"...","description":"...","priority":2}]}\n\`\`\`\nParent context: ${body.context ?? ""}\nExisting: ${JSON.stringify(existing.map((t) => t.taskName))}`,
        },
      );
      return jsonOk({ items: parseSuggestedItems(text) });
    }

    const existing = body.projectId
      ? await listIncompleteTodosByProjectId(db, userId, body.projectId)
      : await listTodos(db, userId);
    const { text } = await trackedGenerateText(
      db,
      { userId, feature: "suggest_tasks" },
      {
        contents: `Suggest missing tasks. Reply with a markdown JSON fence:\n\`\`\`json\n{"todos":[{"taskName":"...","description":"...","priority":2}]}\n\`\`\`\nContext: ${body.context ?? ""}\nExisting: ${JSON.stringify(existing.map((t) => t.taskName).slice(0, 40))}`,
      },
    );
    return jsonOk({ items: parseSuggestedItems(text) });
  });
}
