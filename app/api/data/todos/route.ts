import { withAuthedDb, jsonOk, jsonError, readJsonBody } from "@/lib/data/http";
import {
  createTodo,
  countTodos,
  getOpenTodoCountsByLabel,
  getTodosByIds,
  groupTodosByDate,
  listCompletedTodos,
  listCompletedTodosByLabelId,
  listCompletedTodosByProjectId,
  listHighPriorityTodos,
  listIncompleteTodos,
  listIncompleteTodosByLabelId,
  listIncompleteTodosByProjectId,
  listNoDueDateTodos,
  listOverdueTodos,
  listTodayTodos,
  listTodos,
  listTodosByProjectId,
} from "@/lib/data/todos";
import { EMBEDDING_MODEL } from "@/convex/lib/gemini";
import { trackedEmbed } from "@/lib/ai/tracking";
import { canAttemptSoftAiCall } from "@/lib/data/aiCalls";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return withAuthedDb(request, async (db, userId) => {
    const { searchParams } = new URL(request.url);
    const filter = searchParams.get("filter");
    const projectId = searchParams.get("projectId");
    const labelId = searchParams.get("labelId");
    const tzRaw = searchParams.get("tzOffsetMinutes");
    const tzOffsetMinutes =
      tzRaw === null || tzRaw === "" ? undefined : Number(tzRaw);

    if (projectId) {
      if (filter === "completed") {
        return jsonOk(
          await listCompletedTodosByProjectId(db, userId, projectId),
        );
      }
      if (filter === "incomplete") {
        return jsonOk(
          await listIncompleteTodosByProjectId(db, userId, projectId),
        );
      }
      return jsonOk(await listTodosByProjectId(db, userId, projectId));
    }

    if (labelId) {
      if (filter === "completed") {
        return jsonOk(await listCompletedTodosByLabelId(db, userId, labelId));
      }
      return jsonOk(await listIncompleteTodosByLabelId(db, userId, labelId));
    }

    switch (filter) {
      case "completed":
        return jsonOk(await listCompletedTodos(db, userId));
      case "incomplete":
        return jsonOk(await listIncompleteTodos(db, userId));
      case "total":
        return jsonOk({ total: await countTodos(db, userId) });
      case "today":
        return jsonOk(await listTodayTodos(db, userId, tzOffsetMinutes));
      case "overdue":
        return jsonOk(await listOverdueTodos(db, userId, tzOffsetMinutes));
      case "by-date":
        return jsonOk(await groupTodosByDate(db, userId, tzOffsetMinutes));
      case "high-priority":
        return jsonOk(await listHighPriorityTodos(db, userId));
      case "no-due-date":
        return jsonOk(await listNoDueDateTodos(db, userId));
      case "open-counts-by-label":
        return jsonOk(await getOpenTodoCountsByLabel(db, userId));
      case null:
      case "":
        return jsonOk(await listTodos(db, userId));
      default:
        return jsonError("Unknown filter", 400);
    }
  });
}

export async function POST(request: Request) {
  return withAuthedDb(request, async (db, userId) => {
    const body = await readJsonBody<{
      action?: string;
      ids?: string[];
      taskName?: string;
      description?: string;
      priority?: number;
      dueDate?: number;
      projectId?: string;
      labelId?: string;
      withEmbedding?: boolean;
    }>(request);

    if (body.action === "byIds") {
      return jsonOk(await getTodosByIds(db, userId, body.ids ?? []));
    }

    if (
      !body.taskName ||
      body.priority === undefined ||
      body.dueDate === undefined ||
      !body.projectId ||
      !body.labelId
    ) {
      return jsonError("Missing required fields", 400);
    }

    // Soft-skip embedding when over the shared Gemini budget or the
    // monthly credit quota so the task still saves; cron / rename refresh
    // will backfill later.
    let embedding: number[] | undefined;
    if (body.withEmbedding !== false) {
      const canEmbed = await canAttemptSoftAiCall(db, userId, {
        model: EMBEDDING_MODEL,
      });
      if (canEmbed) {
        try {
          embedding = await trackedEmbed(
            db,
            { userId, feature: "embedding" },
            body.taskName,
          );
        } catch (error) {
          console.error(
            "Embedding failed; creating todo without vector",
            error,
          );
        }
      }
    }

    const id = await createTodo(db, userId, {
      taskName: body.taskName,
      description: body.description,
      priority: body.priority,
      dueDate: body.dueDate,
      projectId: body.projectId,
      labelId: body.labelId,
      embedding,
    });
    if (!id) return jsonError("Could not create todo", 400);
    return jsonOk({ id }, { status: 201 });
  });
}
