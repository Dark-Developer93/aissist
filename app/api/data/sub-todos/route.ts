import { withAuthedDb, jsonOk, jsonError, readJsonBody } from "@/lib/data/http";
import {
  createSubTodo,
  listCompletedSubTodos,
  listIncompleteSubTodos,
  listSubTodosByParentId,
} from "@/lib/data/subTodos";
import { EMBEDDING_MODEL } from "@/convex/lib/gemini";
import { trackedEmbed } from "@/lib/ai/tracking";
import { canAttemptSoftAiCall } from "@/lib/data/aiCalls";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return withAuthedDb(request, async (db, userId) => {
    const { searchParams } = new URL(request.url);
    const parentId = searchParams.get("parentId");
    if (!parentId) return jsonError("parentId is required", 400);
    const filter = searchParams.get("filter");
    if (filter === "completed") {
      return jsonOk(await listCompletedSubTodos(db, userId, parentId));
    }
    if (filter === "incomplete") {
      return jsonOk(await listIncompleteSubTodos(db, userId, parentId));
    }
    return jsonOk(await listSubTodosByParentId(db, userId, parentId));
  });
}

export async function POST(request: Request) {
  return withAuthedDb(request, async (db, userId) => {
    const body = await readJsonBody<{
      taskName?: string;
      description?: string;
      priority?: number;
      dueDate?: number;
      projectId?: string;
      labelId?: string;
      parentId?: string;
      withEmbedding?: boolean;
    }>(request);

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

    // Soft-skip embedding when over the shared Gemini budget or the
    // monthly credit quota so the sub-task still saves; cron / rename
    // refresh will backfill later.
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
            "Embedding failed; creating sub-todo without vector",
            error,
          );
        }
      }
    }

    const id = await createSubTodo(db, userId, {
      taskName: body.taskName,
      description: body.description,
      priority: body.priority,
      dueDate: body.dueDate,
      projectId: body.projectId,
      labelId: body.labelId,
      parentId: body.parentId,
      embedding,
    });
    if (!id) return jsonError("Could not create sub-todo", 400);
    return jsonOk({ id }, { status: 201 });
  });
}
