import { v } from "convex/values";

import { action } from "../_generated/server";
import { api } from "../_generated/api";
import { Doc } from "../_generated/dataModel";
import { handleUserId } from "../auth";
import { getEmbeddingsWithAI } from "./ai";

export const searchTasks = action({
  args: {
    query: v.string(),
  },
  handler: async (ctx, { query }): Promise<Doc<"todos">[]> => {
    const userId = await handleUserId(ctx);
    if (!userId || !query.trim()) {
      return [];
    }

    const embedding = await getEmbeddingsWithAI(query);

    const matches = await ctx.vectorSearch("todos", "by_embedding", {
      vector: embedding,
      limit: 16,
      filter: (q) => q.eq("userId", userId),
    });

    const todos = await ctx.runQuery(api.queries.todos.getTodosByIds, {
      ids: matches.map((match) => match._id),
    });

    return todos;
  },
});
