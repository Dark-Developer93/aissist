import { withAuthedDb, jsonOk, jsonError, readJsonBody } from "@/lib/data/http";
import { deleteSubTodo, setSubTodoCompleted } from "@/lib/data/subTodos";

export const runtime = "nodejs";

type Params = { params: { taskId: string } };

export async function PATCH(request: Request, { params }: Params) {
  return withAuthedDb(request, async (db, userId) => {
    const body = await readJsonBody<{ isCompleted?: boolean }>(request);
    if (typeof body.isCompleted !== "boolean") {
      return jsonError("isCompleted is required", 400);
    }
    const id = await setSubTodoCompleted(
      db,
      userId,
      params.taskId,
      body.isCompleted,
    );
    if (!id) return jsonError("Not found", 404);
    return jsonOk({ id });
  });
}

export async function DELETE(request: Request, { params }: Params) {
  return withAuthedDb(request, async (db, userId) => {
    const id = await deleteSubTodo(db, userId, params.taskId);
    if (!id) return jsonError("Not found", 404);
    return jsonOk({ id });
  });
}
