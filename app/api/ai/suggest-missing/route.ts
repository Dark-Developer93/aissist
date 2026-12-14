import {
  withAuthedWorkspace,
  jsonOk,
  jsonError,
  readJsonBody,
} from "@/lib/data/http";
import { assertAiCallAllowed } from "@/lib/data/aiCalls";
import { listIncompleteTodosByProjectId, listTodos } from "@/lib/data/todos";
import { listIncompleteSubTodos } from "@/lib/data/subTodos";
import { trackedGenerateText } from "@/lib/ai/tracking";
import { parseSuggestedItems } from "@/convex/lib/suggestParse";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return withAuthedWorkspace(request, async (db, access) => {
    const body = await readJsonBody<{
      mode?: "tasks" | "subtasks";
      projectId?: string;
      parentId?: string;
      context?: string;
    }>(request);

    await assertAiCallAllowed(db, access.userId, { orgId: access.orgId });

    if (body.mode === "subtasks") {
      if (!body.parentId) return jsonError("parentId required", 400);
      const existing = await listIncompleteSubTodos(db, access, body.parentId);
      const { text } = await trackedGenerateText(
        db,
        {
          userId: access.userId,
          feature: "suggest_subtasks",
          orgId: access.orgId,
        },
        {
          contents: `Suggest missing subtasks. Reply with a markdown JSON fence:\n\`\`\`json\n{"todos":[{"taskName":"...","description":"...","priority":2}]}\n\`\`\`\nParent context: ${body.context ?? ""}\nExisting: ${JSON.stringify(existing.map((t) => t.taskName))}`,
        },
      );
      return jsonOk({ items: parseSuggestedItems(text) });
    }

    const existing = body.projectId
      ? await listIncompleteTodosByProjectId(db, access, body.projectId)
      : await listTodos(db, access);
    const { text } = await trackedGenerateText(
      db,
      { userId: access.userId, feature: "suggest_tasks", orgId: access.orgId },
      {
        contents: `Suggest missing tasks. Reply with a markdown JSON fence:\n\`\`\`json\n{"todos":[{"taskName":"...","description":"...","priority":2}]}\n\`\`\`\nContext: ${body.context ?? ""}\nExisting: ${JSON.stringify(existing.map((t) => t.taskName).slice(0, 40))}`,
      },
    );
    return jsonOk({ items: parseSuggestedItems(text) });
  });
}
