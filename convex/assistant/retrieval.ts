import type { GenericActionCtx } from "convex/server";

import { internal } from "../_generated/api";
import type { DataModel, Id } from "../_generated/dataModel";
import type { AiFeature } from "../lib/aiCallSchema";
import { trackedEmbed } from "../lib/aiTracking";

// Vector retrieval over the signed-in user's tasks and sub-tasks. Shared
// by "Ask your tasks" and the assistant's search_tasks tool.

/**
 * Cosine-similarity floor for a hit to count as relevant. gemini-embedding-001
 * scores unrelated short texts around 0.4-0.55 and real matches above ~0.6,
 * so anything under this is treated as "nothing found".
 */
export const MIN_RELEVANCE_SCORE = 0.6;
const PER_TABLE_LIMIT = 8;

export async function retrieveTasks(
  ctx: GenericActionCtx<DataModel>,
  userId: Id<"users">,
  query: string,
  options: { feature: AiFeature; limit?: number; minScore?: number },
) {
  const limit = options.limit ?? 6;
  const minScore = options.minScore ?? MIN_RELEVANCE_SCORE;
  const vector = await trackedEmbed(
    ctx,
    { userId, feature: options.feature },
    query,
  );
  const [todoHits, subTodoHits] = await Promise.all([
    ctx.vectorSearch("todos", "by_embedding", {
      vector,
      limit: PER_TABLE_LIMIT,
      filter: (q) => q.eq("userId", userId),
    }),
    ctx.vectorSearch("subTodos", "by_embedding", {
      vector,
      limit: PER_TABLE_LIMIT,
      filter: (q) => q.eq("userId", userId),
    }),
  ]);
  const hits = [
    ...todoHits.map((hit) => ({
      table: "todos" as const,
      id: hit._id as string,
      score: hit._score,
    })),
    ...subTodoHits.map((hit) => ({
      table: "subTodos" as const,
      id: hit._id as string,
      score: hit._score,
    })),
  ]
    .filter((hit) => hit.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
  if (hits.length === 0) return [];
  return ctx.runQuery(internal.assistant.data.getRetrievedDocs, {
    userId,
    hits,
  });
}
