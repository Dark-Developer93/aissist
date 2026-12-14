import {
  withAuthedWorkspace,
  jsonOk,
  jsonError,
  readJsonBody,
} from "@/lib/data/http";
import { refreshTitleEmbedding } from "@/lib/data/lifecycle";
import {
  deleteSubTodo,
  setSubTodoCompleted,
  updateSubTodo,
} from "@/lib/data/subTodos";

export const runtime = "nodejs";

type Params = { params: { taskId: string } };

export async function PATCH(request: Request, { params }: Params) {
  return withAuthedWorkspace(request, async (db, access) => {
    const body = await readJsonBody<{
      isCompleted?: boolean;
      taskName?: string;
      description?: string;
      priority?: number;
      dueDate?: number;
      projectId?: string;
      labelId?: string;
      parentId?: string;
    }>(request);

    if (typeof body.isCompleted === "boolean") {
      const id = await setSubTodoCompleted(
        db,
        access,
        params.taskId,
        body.isCompleted,
      );
      if (!id) return jsonError("Not found", 404);
      return jsonOk({ id });
    }

    if (
      !body.taskName ||
      body.priority === undefined ||
      body.dueDate === undefined ||
      !body.projectId ||
      !body.labelId ||
      !body.parentId
    ) {
      return jsonError("Missing required fields", 400);
    }

    const result = await updateSubTodo(db, access, {
      taskId: params.taskId,
      taskName: body.taskName,
      description: body.description,
      priority: body.priority,
      dueDate: body.dueDate,
      projectId: body.projectId,
      labelId: body.labelId,
      parentId: body.parentId,
    });
    if (!result) return jsonError("Not found", 404);

    if (result.renamed) {
      await refreshTitleEmbedding(
        db,
        access.userId,
        "subtask",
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
    const id = await deleteSubTodo(db, access, params.taskId);
    if (!id) return jsonError("Not found", 404);
    return jsonOk({ id });
  });
}
