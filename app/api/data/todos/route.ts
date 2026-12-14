import {
  withAuthedWorkspace,
  jsonOk,
  jsonError,
  readJsonBody,
} from "@/lib/data/http";
import {
  createTodo,
  countTodos,
  getOpenTodoCountsByLabel,
  getTodosByIds,
  groupTodosByDate,
  listAssignedToMeTodos,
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
import { getOrgMembership } from "@/lib/data/access";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return withAuthedWorkspace(request, async (db, access) => {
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
          await listCompletedTodosByProjectId(db, access, projectId),
        );
      }
      if (filter === "incomplete") {
        return jsonOk(
          await listIncompleteTodosByProjectId(db, access, projectId),
        );
      }
      return jsonOk(await listTodosByProjectId(db, access, projectId));
    }

    if (labelId) {
      if (filter === "completed") {
        return jsonOk(await listCompletedTodosByLabelId(db, access, labelId));
      }
      return jsonOk(await listIncompleteTodosByLabelId(db, access, labelId));
    }

    switch (filter) {
      case "completed":
        return jsonOk(await listCompletedTodos(db, access));
      case "incomplete":
        return jsonOk(await listIncompleteTodos(db, access));
      case "total":
        return jsonOk({ total: await countTodos(db, access) });
      case "today":
        return jsonOk(await listTodayTodos(db, access, tzOffsetMinutes));
      case "overdue":
        return jsonOk(await listOverdueTodos(db, access, tzOffsetMinutes));
      case "by-date":
        return jsonOk(await groupTodosByDate(db, access, tzOffsetMinutes));
      case "high-priority":
        return jsonOk(await listHighPriorityTodos(db, access));
      case "no-due-date":
        return jsonOk(await listNoDueDateTodos(db, access));
      case "assigned-to-me":
        return jsonOk(await listAssignedToMeTodos(db, access));
      case "open-counts-by-label":
        return jsonOk(await getOpenTodoCountsByLabel(db, access));
      case null:
      case "":
        return jsonOk(await listTodos(db, access));
      default:
        return jsonError("Unknown filter", 400);
    }
  });
}

export async function POST(request: Request) {
  return withAuthedWorkspace(request, async (db, access) => {
    const body = await readJsonBody<{
      action?: string;
      ids?: string[];
      taskName?: string;
      description?: string;
      priority?: number;
      dueDate?: number;
      projectId?: string;
      labelId?: string;
      assigneeId?: string | null;
      withEmbedding?: boolean;
    }>(request);

    if (body.action === "byIds") {
      return jsonOk(await getTodosByIds(db, access, body.ids ?? []));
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

    if (body.assigneeId && !access.orgId) {
      return jsonError("Tasks can only be assigned in an organization", 400);
    }

    if (body.assigneeId && access.orgId) {
      const membership = await getOrgMembership(
        db,
        access.orgId,
        body.assigneeId,
      );
      if (!membership) {
        return jsonError("Assignee must be an organization member", 400);
      }
    }

    let embedding: number[] | undefined;
    if (body.withEmbedding !== false) {
      const canEmbed = await canAttemptSoftAiCall(db, access.userId, {
        model: EMBEDDING_MODEL,
        orgId: access.orgId,
      });
      if (canEmbed) {
        try {
          embedding = await trackedEmbed(
            db,
            {
              userId: access.userId,
              feature: "embedding",
              orgId: access.orgId,
            },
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

    const id = await createTodo(db, access, {
      taskName: body.taskName,
      description: body.description,
      priority: body.priority,
      dueDate: body.dueDate,
      projectId: body.projectId,
      labelId: body.labelId,
      assigneeId: body.assigneeId,
      embedding,
    });
    if (!id) return jsonError("Could not create todo", 400);
    return jsonOk({ id }, { status: 201 });
  });
}
