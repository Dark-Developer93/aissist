import { withAuthedDb, jsonOk, jsonError, readJsonBody } from "@/lib/data/http";
import { refreshTitleEmbedding } from "@/lib/data/lifecycle";
import { deleteTodo, setTodoCompleted, updateTodo } from "@/lib/data/todos";

export const runtime = "nodejs";

type Params = { params: { taskId: string } };

export async function PATCH(request: Request, { params }: Params) {
  return withAuthedDb(request, async (db, userId) => {
    const body = await readJsonBody<{
      isCompleted?: boolean;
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
        userId,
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
      !body.labelId
    ) {
      return jsonError("Missing required fields", 400);
    }

    const result = await updateTodo(db, userId, {
      taskId: params.taskId,
      taskName: body.taskName,
      description: body.description,
      priority: body.priority,
      dueDate: body.dueDate,
      projectId: body.projectId,
      labelId: body.labelId,
    });
    if (!result) return jsonError("Not found", 404);

    if (result.renamed) {
      await refreshTitleEmbedding(db, userId, "task", result.id, body.taskName);
    }

    return jsonOk({ id: result.id, renamed: result.renamed });
  });
}

export async function DELETE(request: Request, { params }: Params) {
  return withAuthedDb(request, async (db, userId) => {
    const id = await deleteTodo(db, userId, params.taskId);
    if (!id) return jsonError("Not found", 404);
    return jsonOk({ id });
  });
}
