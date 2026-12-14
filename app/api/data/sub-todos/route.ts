import {
  withAuthedWorkspace,
  jsonOk,
  jsonError,
  readJsonBody,
} from "@/lib/data/http";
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
  return withAuthedWorkspace(request, async (db, access) => {
    const { searchParams } = new URL(request.url);
    const parentId = searchParams.get("parentId");
    if (!parentId) return jsonError("parentId is required", 400);
    const filter = searchParams.get("filter");
    if (filter === "completed") {
      return jsonOk(await listCompletedSubTodos(db, access, parentId));
    }
    if (filter === "incomplete") {
      return jsonOk(await listIncompleteSubTodos(db, access, parentId));
    }
    return jsonOk(await listSubTodosByParentId(db, access, parentId));
  });
}

export async function POST(request: Request) {
  return withAuthedWorkspace(request, async (db, access) => {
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
            "Embedding failed; creating sub-todo without vector",
            error,
          );
        }
      }
    }

    const id = await createSubTodo(db, access, {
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
