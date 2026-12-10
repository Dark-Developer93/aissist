import { v } from "convex/values";
import { internalQuery, mutation, query } from "../_generated/server";
import { handleUserId } from "../auth";
import {
  AI_LABEL_NAME,
  DEFAULT_LABEL_NAME,
  findSystemLabel,
} from "../lib/systemData";

export const getLabels = query({
  args: {},
  handler: async (ctx) => {
    const userId = await handleUserId(ctx);
    if (userId) {
      const userLabels = await ctx.db
        .query("labels")
        .filter((q) => q.eq(q.field("userId"), userId))
        .collect();

      // Only shared system labels; this used to return every user's labels.
      const systemLabels = await ctx.db
        .query("labels")
        .filter((q) => q.eq(q.field("type"), "system"))
        .collect();

      return [...systemLabels, ...userLabels];
    }
    return [];
  },
});

export const getLabelByLabelId = query({
  args: {
    labelId: v.id("labels"),
  },
  handler: async (ctx, { labelId }) => {
    const userId = await handleUserId(ctx);
    if (userId) {
      const project = await ctx.db
        .query("labels")
        .filter((q) => q.eq(q.field("_id"), labelId))
        .collect();

      return project?.[0] || null;
    }
    return null;
  },
});

/** The label new tasks default to ("Get Started"). */
export const getDefaultLabel = query({
  args: {},
  handler: async (ctx) => {
    const userId = await handleUserId(ctx);
    if (!userId) {
      return null;
    }
    return findSystemLabel(ctx, DEFAULT_LABEL_NAME);
  },
});

/** Id of the label AI-suggested tasks are filed under. */
export const getAiLabelId = internalQuery({
  args: {},
  handler: async (ctx) => {
    const label = await findSystemLabel(ctx, AI_LABEL_NAME);
    return label?._id ?? null;
  },
});

export const createALabel = mutation({
  args: {
    name: v.string(),
  },
  handler: async (ctx, { name }) => {
    try {
      const userId = await handleUserId(ctx);
      if (userId) {
        const newTaskId = await ctx.db.insert("labels", {
          userId,
          name,
          type: "user",
        });
        return newTaskId;
      }

      return null;
    } catch (err) {
      console.log("Error occurred during createALabel mutation", err);

      return null;
    }
  },
});
