import { v } from "convex/values";

import { internal } from "../_generated/api";
import { action } from "../_generated/server";
import { handleUserId } from "../auth";
import { checkRateLimit, trackedEmbed } from "../lib/aiTracking";
import {
  DUPLICATE_RESULT_LIMIT,
  DUPLICATE_SOFT_SCORE,
  duplicateSeverity,
  filterDuplicateHits,
  type DuplicateSeverity,
  type SimilarityHit,
} from "../lib/smart/duplicates";

type TodoSummary = {
  id: string;
  title: string;
  dueDate: number;
  priority: number;
  isCompleted: boolean;
  projectId: string;
  labelId: string;
};

export type DuplicateCheckResult = {
  matches: SimilarityHit[];
  severity: DuplicateSeverity;
};

/**
 * Embeds a draft title and warns when a very similar open task already
 * exists. Uses the same 1536-dim gemini-embedding-001 space as search.
 */
export const check = action({
  args: {
    title: v.string(),
    excludeTodoId: v.optional(v.string()),
  },
  handler: async (ctx, { title, excludeTodoId }): Promise<DuplicateCheckResult> => {
    const userId = await handleUserId(ctx);
    if (!userId) {
      throw new Error("You need to be signed in");
    }
    const trimmed = title.trim().slice(0, 200);
    if (trimmed.length < 2) {
      return { matches: [], severity: "none" };
    }

    const limited = await checkRateLimit(ctx, userId);
    if (limited) {
      throw new Error(
        `Rate limited. Try again in ${limited.retryAfterSeconds}s`,
      );
    }

    const vector = await trackedEmbed(
      ctx,
      { userId, feature: "duplicates" },
      trimmed,
    );

    const hits = await ctx.vectorSearch("todos", "by_embedding", {
      vector,
      limit: 10,
      filter: (q) => q.eq("userId", userId),
    });

    const candidateIds = hits
      .filter((hit) => hit._score >= DUPLICATE_SOFT_SCORE)
      .map((hit) => hit._id as string)
      .filter((id) => id !== excludeTodoId);

    if (candidateIds.length === 0) {
      return { matches: [], severity: "none" };
    }

    const docs: TodoSummary[] = await ctx.runQuery(
      internal.smart.data.getTodosByIds,
      { userId, ids: candidateIds },
    );
    const byId = new Map(docs.map((doc: TodoSummary) => [doc.id, doc]));
    const scored: SimilarityHit[] = [];
    for (const hit of hits) {
      const doc = byId.get(hit._id as string);
      if (!doc) continue;
      scored.push({
        id: doc.id,
        title: doc.title,
        score: hit._score,
        isCompleted: doc.isCompleted,
      });
    }

    const matches = filterDuplicateHits(scored, {
      limit: DUPLICATE_RESULT_LIMIT,
    });
    const top = matches[0];
    return {
      matches,
      severity: top ? duplicateSeverity(top.score) : "none",
    };
  },
});
