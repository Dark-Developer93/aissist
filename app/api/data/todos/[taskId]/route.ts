import {
  withAuthedWorkspace,
  jsonOk,
  jsonError,
  readJsonBody,
} from "@/lib/data/http";
import { getOrgMembership } from "@/lib/data/access";
import { refreshTitleEmbedding } from "@/lib/data/lifecycle";
import {
  deleteTodo,
  setTodoAssignee,
  setTodoCompleted,
  updateTodo,
} from "@/lib/data/todos";

export const runtime = "nodejs";

type Params = { params: { taskId: string } };

export async function PATCH(request: Request, { params }: Params) {
  return withAuthedWorkspace(request, async (db, access) => {
    const body = await readJsonBody<{
      isCompleted?: boolean;
      assigneeId?: string | null;
      taskName?: string;
      description?: string;
      priority?: number;
      dueDate?: number;
      projectId?: string;
      labelId?: string;
    }>(request);

    if (typeof body.isCompleted === "boolean") {
      const id = await setTodoCompleted(
        db,
        access,
        params.taskId,
        body.isCompleted,
      );
      if (!id) return jsonError("Not found", 404);
      return jsonOk({ id });
    }

    if (body.assigneeId !== undefined && !body.taskName) {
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
      const id = await setTodoAssignee(
        db,
        access,
        params.taskId,
        body.assigneeId,
      );
      if (!id) return jsonError("Not found", 404);
      return jsonOk({ id });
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

    const result = await updateTodo(db, access, {
      taskId: params.taskId,
      taskName: body.taskName,
      description: body.description,
      priority: body.priority,
      dueDate: body.dueDate,
      projectId: body.projectId,
      labelId: body.labelId,
      assigneeId: body.assigneeId,
    });
    if (!result) return jsonError("Not found", 404);

    if (result.renamed) {
      await refreshTitleEmbedding(
        db,
        access.userId,
        "task",
        result.id,
        body.taskName,
        access.orgId,
      );
    }

    return jsonOk({ id: result.id, renamed: result.renamed });
  });
}

export async function DELETE(request: Request, { params }: Params) {
  return withAuthedWorkspace(request, async (db, access) => {
    const id = await deleteTodo(db, access, params.taskId);
    if (!id) return jsonError("Not found", 404);
    return jsonOk({ id });
  });
}
