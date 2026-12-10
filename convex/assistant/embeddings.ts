import { v } from "convex/values";

import { internal } from "../_generated/api";
import { internalAction } from "../_generated/server";
import { trackedEmbed } from "../lib/aiTracking";
import { targetValidator } from "../lib/assistant/proposal";

/**
 * Re-embeds a task after the assistant or capture flow creates or renames
 * it, so it shows up in semantic search and "Ask your tasks". Scheduled
 * from the mutations; failures are logged and don't affect the task.
 */
export const refreshEmbedding = internalAction({
  args: { userId: v.id("users"), target: targetValidator, id: v.string() },
  handler: async (ctx, { userId, target, id }): Promise<void> => {
    const title = await ctx.runQuery(internal.assistant.data.getForEmbedding, {
      userId,
      target,
      id,
    });
    if (!title) return;
    try {
      const embedding = await trackedEmbed(
        ctx,
        { userId, feature: "embedding" },
        title,
      );
      await ctx.runMutation(internal.assistant.mutations.saveEmbedding, {
        userId,
        target,
        id,
        expectedTitle: title,
        embedding,
      });
    } catch (error) {
      console.warn(
        "Could not embed task",
        error instanceof Error ? error.message : error,
      );
    }
  },
});
