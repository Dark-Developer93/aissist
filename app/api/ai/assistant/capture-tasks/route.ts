import { createCapturedTasks } from "@/lib/data/assistant";
import {
  withAuthedWorkspace,
  jsonOk,
  jsonError,
  readJsonBody,
} from "@/lib/data/http";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return withAuthedWorkspace(request, async (db, access) => {
    const body = await readJsonBody<{
      tasks?: Array<{
        title: string;
        description?: string;
        dueDate: number;
        priority: number;
        projectId?: string;
      }>;
    }>(request);
    if (!body.tasks) return jsonError("Missing tasks", 400);
    return jsonOk(await createCapturedTasks(db, access, body.tasks));
  });
}
