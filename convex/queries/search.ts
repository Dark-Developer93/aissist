import { v } from "convex/values";

import { action, internalQuery } from "../_generated/server";
import { api, internal } from "../_generated/api";
import { Doc, Id } from "../_generated/dataModel";
import { getAuthUserId } from "../lib/ownership";
import { checkRateLimit, trackedEmbed } from "../lib/aiTracking";

const RESULT_LIMIT = 16;

/** Maps matched sub-task ids to their parent todo ids (only the caller's own). */
export const getParentIdsOfSubTodos = internalQuery({
  args: { ids: v.array(v.id("subTodos")) },
  handler: async (ctx, { ids }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return [];
    }
    const docs = await Promise.all(ids.map((id) => ctx.db.get(id)));
    return docs.map((doc) =>
      doc && doc.userId === userId ? doc.parentId : null,
    );
  },
});

/**
 * Semantic search over the signed-in user's tasks.
 *
 * Embeds the query with the same model/dimensions as stored tasks, runs a
 * vector search over both todos and sub-tasks (a sub-task hit surfaces its
 * parent task), and returns the matching todos ordered by best score.
 * Tasks without a valid 1536-dimension embedding are not in the vector
 * index; see convex/migrations/embeddings.ts to backfill them.
 */
export const searchTasks = action({
  args: {
    query: v.string(),
  },
  handler: async (ctx, { query }): Promise<Doc<"todos">[]> => {
    const userId = await getAuthUserId(ctx);
    const trimmedQuery = query.trim();
    if (!userId || !trimmedQuery) {
      return [];
    }

    const limited = await checkRateLimit(ctx, userId);
    if (limited) {
      throw new Error(
        `You're sending requests faster than the free Gemini tier allows. Try again in ${limited.retryAfterSeconds}s.`,
      );
    }

    const embedding = await trackedEmbed(
      ctx,
      { userId, feature: "search" },
      trimmedQuery,
    );

    const [todoMatches, subTodoMatches] = await Promise.all([
      ctx.vectorSearch("todos", "by_embedding", {
        vector: embedding,
        limit: RESULT_LIMIT,
        filter: (q) => q.eq("userId", userId),
      }),
      ctx.vectorSearch("subTodos", "by_embedding", {
        vector: embedding,
        limit: RESULT_LIMIT,
        filter: (q) => q.eq("userId", userId),
      }),
    ]);

    const parentIds: (Id<"todos"> | null)[] =
      subTodoMatches.length > 0
        ? await ctx.runQuery(internal.queries.search.getParentIdsOfSubTodos, {
            ids: subTodoMatches.map((match) => match._id),
          })
        : [];

    // Best score per todo, whether it matched directly or via a sub-task.
    const bestScore = new Map<Id<"todos">, number>();
    const addScore = (id: Id<"todos">, score: number) => {
      const previous = bestScore.get(id);
      if (previous === undefined || score > previous) {
        bestScore.set(id, score);
      }
    };
    todoMatches.forEach((match) => addScore(match._id, match._score));
    subTodoMatches.forEach((match, index) => {
      const parentId = parentIds[index];
      if (parentId) {
        addScore(parentId, match._score);
      }
    });

    const rankedIds = [...bestScore.entries()]
      .sort(([, a], [, b]) => b - a)
      .slice(0, RESULT_LIMIT)
      .map(([id]) => id);

    if (rankedIds.length === 0) {
      return [];
    }

    return ctx.runQuery(api.queries.todos.getTodosByIds, { ids: rankedIds });
  },
});
