import { createCapturedTasks } from "@/lib/data/assistant";
import { withAuthedDb, jsonOk, jsonError, readJsonBody } from "@/lib/data/http";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return withAuthedDb(request, async (db, userId) => {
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
    return jsonOk(await createCapturedTasks(db, userId, body.tasks));
  });
}
