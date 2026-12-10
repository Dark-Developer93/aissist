import { v } from "convex/values";
import { internalQuery, mutation, query } from "../_generated/server";
import {
  AI_LABEL_NAME,
  DEFAULT_LABEL_NAME,
  findSystemLabel,
} from "../lib/systemData";
import { isProtectedLabelName } from "../lib/labels";
import {
  getAuthUserId,
  getOwnedUserLabel,
  getReadableLabel,
} from "../lib/ownership";

export const getLabels = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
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
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return null;
    }
    return getReadableLabel(ctx, labelId, userId);
  },
});

/** The label new tasks default to ("Get Started"). */
export const getDefaultLabel = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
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
      const userId = await getAuthUserId(ctx);
      if (userId) {
        const trimmed = name.trim();
        if (!trimmed) {
          return null;
        }
        const newTaskId = await ctx.db.insert("labels", {
          userId,
          name: trimmed,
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

export const renameLabel = mutation({
  args: {
    labelId: v.id("labels"),
    name: v.string(),
  },
  handler: async (ctx, { labelId, name }) => {
    try {
      const userId = await getAuthUserId(ctx);
      if (!userId) {
        return null;
      }
      const label = await getOwnedUserLabel(ctx, labelId, userId);
      if (!label) {
        return null;
      }
      const trimmed = name.trim();
      if (!trimmed) {
        return null;
      }
      await ctx.db.patch(labelId, { name: trimmed });
      return labelId;
    } catch (err) {
      console.log("Error occurred during renameLabel mutation", err);
      return null;
    }
  },
});

/**
 * Deletes a user label after moving its todos and sub-todos to the default
 * system label. Tasks are never deleted. System / default / AI labels are
 * rejected.
 */
export const deleteLabel = mutation({
  args: {
    labelId: v.id("labels"),
  },
  handler: async (ctx, { labelId }) => {
    try {
      const userId = await getAuthUserId(ctx);
      if (!userId) {
        return null;
      }
      const label = await getOwnedUserLabel(ctx, labelId, userId);
      if (!label || isProtectedLabelName(label.name)) {
        return null;
      }

      const defaultLabel = await findSystemLabel(ctx, DEFAULT_LABEL_NAME);
      if (!defaultLabel) {
        return null;
      }
      // Never reassign onto the label being deleted.
      if (defaultLabel._id === labelId) {
        return null;
      }

      const [todos, subTodos] = await Promise.all([
        ctx.db
          .query("todos")
          .filter((q) => q.eq(q.field("userId"), userId))
          .filter((q) => q.eq(q.field("labelId"), labelId))
          .collect(),
        ctx.db
          .query("subTodos")
          .filter((q) => q.eq(q.field("userId"), userId))
          .filter((q) => q.eq(q.field("labelId"), labelId))
          .collect(),
      ]);

      await Promise.all([
        ...todos.map((todo) =>
          ctx.db.patch(todo._id, { labelId: defaultLabel._id }),
        ),
        ...subTodos.map((subTodo) =>
          ctx.db.patch(subTodo._id, { labelId: defaultLabel._id }),
        ),
      ]);

      await ctx.db.delete(labelId);
      return labelId;
    } catch (err) {
      console.log("Error occurred during deleteLabel mutation", err);
      return null;
    }
  },
});
