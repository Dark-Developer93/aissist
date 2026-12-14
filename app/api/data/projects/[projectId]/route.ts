import { withAuthedWorkspace, jsonOk, jsonError } from "@/lib/data/http";
import {
  deleteProject,
  deleteProjectAndItsTasks,
  getProjectById,
  ProjectHasTasksError,
} from "@/lib/data/projects";

export const runtime = "nodejs";

type Params = { params: { projectId: string } };

export async function GET(request: Request, { params }: Params) {
  return withAuthedWorkspace(request, async (db, access) => {
    return jsonOk(await getProjectById(db, access, params.projectId));
  });
}

export async function DELETE(request: Request, { params }: Params) {
  return withAuthedWorkspace(request, async (db, access) => {
    const { searchParams } = new URL(request.url);
    if (searchParams.get("withTasks") === "1") {
      await deleteProjectAndItsTasks(db, access, params.projectId);
      return jsonOk({ id: params.projectId });
    }
    try {
      const id = await deleteProject(db, access, params.projectId);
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
