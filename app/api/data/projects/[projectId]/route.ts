import { withAuthedDb, jsonOk, jsonError } from "@/lib/data/http";
import {
  deleteProject,
  deleteProjectAndItsTasks,
  getProjectById,
  ProjectHasTasksError,
} from "@/lib/data/projects";

export const runtime = "nodejs";

type Params = { params: { projectId: string } };

export async function GET(request: Request, { params }: Params) {
  return withAuthedDb(request, async (db, userId) => {
    return jsonOk(await getProjectById(db, userId, params.projectId));
  });
}

export async function DELETE(request: Request, { params }: Params) {
  return withAuthedDb(request, async (db, userId) => {
    const { searchParams } = new URL(request.url);
    if (searchParams.get("withTasks") === "1") {
      await deleteProjectAndItsTasks(db, userId, params.projectId);
      return jsonOk({ id: params.projectId });
    }
    try {
      const id = await deleteProject(db, userId, params.projectId);
      if (!id) return jsonError("Not found", 404);
      return jsonOk({ id });
    } catch (error) {
      if (error instanceof ProjectHasTasksError) {
        return jsonError(error.message, 409);
      }
      throw error;
    }
  });
}
