import { v } from "convex/values";

import { internal } from "../_generated/api";
import { action } from "../_generated/server";
import { handleUserId } from "../auth";
import { checkRateLimit, trackedEmbed } from "../lib/aiTracking";
import {
  suggestMetaFromSimilar,
  type MetaSuggestion,
  type SimilarTaskMeta,
} from "../lib/smart/suggestMeta";

type Catalog = {
  projects: { id: string; name: string }[];
  labels: { id: string; name: string }[];
};

type TodoSummary = {
  id: string;
  title: string;
  dueDate: number;
  priority: number;
  isCompleted: boolean;
  projectId: string;
  labelId: string;
};

export type SuggestMetaResult = MetaSuggestion & {
  projects: Catalog["projects"];
  labels: Catalog["labels"];
};

/**
 * Suggests label, project and priority for a new task from embedding-similar
 * existing tasks owned by the caller.
 */
export const meta = action({
  args: {
    title: v.string(),
  },
  handler: async (ctx, { title }): Promise<SuggestMetaResult> => {
    const userId = await handleUserId(ctx);
    if (!userId) {
      throw new Error("You need to be signed in");
    }
    const trimmed = title.trim().slice(0, 200);
    if (trimmed.length < 2) {
      return {
        projectId: null,
        labelId: null,
        priority: null,
        support: 0,
        topScore: 0,
        projects: [],
        labels: [],
      };
    }

    const limited = await checkRateLimit(ctx, userId);
    if (limited) {
      throw new Error(
        `Rate limited. Try again in ${limited.retryAfterSeconds}s`,
      );
    }

    const vector = await trackedEmbed(
      ctx,
      { userId, feature: "suggest_meta" },
      trimmed,
    );

    const todoHits = await ctx.vectorSearch("todos", "by_embedding", {
      vector,
      limit: 12,
      filter: (q) => q.eq("userId", userId),
    });
    const catalog: Catalog = await ctx.runQuery(
      internal.smart.data.listProjectsAndLabels,
      { userId },
    );

    const docs: TodoSummary[] = await ctx.runQuery(
      internal.smart.data.getTodosByIds,
      {
        userId,
        ids: todoHits.map((hit) => hit._id as string),
      },
    );
    const byId = new Map(docs.map((doc: TodoSummary) => [doc.id, doc]));
    const similar: SimilarTaskMeta[] = [];
    for (const hit of todoHits) {
      const doc = byId.get(hit._id as string);
      if (!doc) continue;
      similar.push({
        id: doc.id,
        score: hit._score,
        projectId: doc.projectId,
        labelId: doc.labelId,
        priority: doc.priority,
        isCompleted: doc.isCompleted,
      });
    }

    const suggestion = suggestMetaFromSimilar(similar);
    return {
      ...suggestion,
      projects: catalog.projects,
      labels: catalog.labels,
    };
  },
});
