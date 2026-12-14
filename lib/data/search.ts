import { and, cosineDistance, sql } from "drizzle-orm";

import type { AppDb } from "@/db/client";
import { subTodos, todos } from "@/db/schema";

import type { AccessContext } from "./access";
import { workspaceSubTodoFilter, workspaceTodoFilter } from "./access";
import { getTodosByIds } from "./todos";
import type { TodoDto } from "./types";

const RESULT_LIMIT = 16;

/**
 * Semantic search via pgvector cosine distance. Caller supplies the query
 * embedding (Gemini). Sub-todo hits surface their parent todo.
 */
export async function searchTasksByEmbedding(
  db: AppDb,
  access: AccessContext,
  embedding: number[],
): Promise<TodoDto[]> {
  const distance = cosineDistance(todos.embedding, embedding);
  const subDistance = cosineDistance(subTodos.embedding, embedding);

  const [todoMatches, subMatches] = await Promise.all([
    db
      .select({
        id: todos.id,
        score: sql<number>`1 - (${distance})`,
      })
      .from(todos)
      .where(
        and(workspaceTodoFilter(access), sql`${todos.embedding} is not null`),
      )
      .orderBy(distance)
      .limit(RESULT_LIMIT),
    db
      .select({
        parentId: subTodos.parentId,
        score: sql<number>`1 - (${subDistance})`,
      })
      .from(subTodos)
      .where(
        and(
          workspaceSubTodoFilter(access),
          sql`${subTodos.embedding} is not null`,
        ),
      )
      .orderBy(subDistance)
      .limit(RESULT_LIMIT),
  ]);

  const bestScore = new Map<string, number>();
  const addScore = (id: string, score: number) => {
    const previous = bestScore.get(id);
    if (previous === undefined || score > previous) {
      bestScore.set(id, score);
    }
  };

  todoMatches.forEach((match) => addScore(match.id, match.score));
  subMatches.forEach((match) => addScore(match.parentId, match.score));

  const rankedIds = [...bestScore.entries()]
    .sort(([, a], [, b]) => b - a)
    .slice(0, RESULT_LIMIT)
    .map(([id]) => id);

  return getTodosByIds(db, access, rankedIds);
}
