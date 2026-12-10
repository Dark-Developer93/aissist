import { v } from "convex/values";

import { mutation, query, action } from "../_generated/server";
import { api } from "../_generated/api";
import { checkRateLimit, trackedEmbed } from "../lib/aiTracking";
import {
  getAuthUserId,
  getOwnedSubTodo,
  getOwnedTodo,
  getReadableLabel,
  getReadableProject,
} from "../lib/ownership";
import { scheduleTitleEmbeddingRefresh } from "../lib/taskLifecycle";

export const get = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId) {
      return await ctx.db
        .query("subTodos")
        .filter((q) => q.eq(q.field("userId"), userId))
        .collect();
    }
    return [];
  },
});

export const getSubTodosByParentId = query({
  args: {
    parentId: v.id("todos"),
  },
  handler: async (ctx, { parentId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId) {
      return await ctx.db
        .query("subTodos")
        .filter((q) => q.eq(q.field("userId"), userId))
        .filter((q) => q.eq(q.field("parentId"), parentId))
        .collect();
    }
    return [];
  },
});

export const checkASubTodo = mutation({
  args: { taskId: v.id("subTodos") },
  handler: async (ctx, { taskId }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return null;
    }
    const subTodo = await getOwnedSubTodo(ctx, taskId, userId);
    if (!subTodo) {
      return null;
    }
    await ctx.db.patch(taskId, { isCompleted: true });
    return taskId;
  },
});

export const unCheckASubTodo = mutation({
  args: { taskId: v.id("subTodos") },
  handler: async (ctx, { taskId }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return null;
    }
    const subTodo = await getOwnedSubTodo(ctx, taskId, userId);
    if (!subTodo) {
      return null;
    }
    await ctx.db.patch(taskId, { isCompleted: false });
    return taskId;
  },
});

export const createASubTodo = mutation({
  args: {
    taskName: v.string(),
    description: v.optional(v.string()),
    priority: v.number(),
    dueDate: v.number(),
    projectId: v.id("projects"),
    labelId: v.id("labels"),
    parentId: v.id("todos"),
    embedding: v.optional(v.array(v.float64())),
  },
  handler: async (
    ctx,
    {
      taskName,
      description,
      priority,
      dueDate,
      projectId,
      labelId,
      parentId,
      embedding,
    },
  ) => {
    try {
      const userId = await getAuthUserId(ctx);
      if (!userId) {
        return null;
      }
      const [parent, project, label] = await Promise.all([
        getOwnedTodo(ctx, parentId, userId),
        getReadableProject(ctx, projectId, userId),
        getReadableLabel(ctx, labelId, userId),
      ]);
      if (!parent || !project || !label) {
        return null;
      }
      const newTaskId = await ctx.db.insert("subTodos", {
        userId,
        parentId,
        taskName,
        description,
        priority,
        dueDate,
        projectId,
        labelId,
        isCompleted: false,
        embedding,
      });
      return newTaskId;
    } catch (err) {
      console.log("Error occurred during createASubTodo mutation", err);

      return null;
    }
  },
});

export const updateSubTodo = mutation({
  args: {
    taskId: v.id("subTodos"),
    parentId: v.id("todos"),
    taskName: v.string(),
    description: v.optional(v.string()),
    priority: v.number(),
    dueDate: v.number(),
    projectId: v.id("projects"),
    labelId: v.id("labels"),
  },
  handler: async (
    ctx,
    {
      taskId,
      taskName,
      description,
      priority,
      dueDate,
      projectId,
      labelId,
      parentId,
    },
  ) => {
    try {
      const userId = await getAuthUserId(ctx);
      if (!userId) {
        return null;
      }
      const [subTodo, parent, project, label] = await Promise.all([
        getOwnedSubTodo(ctx, taskId, userId),
        getOwnedTodo(ctx, parentId, userId),
        getReadableProject(ctx, projectId, userId),
        getReadableLabel(ctx, labelId, userId),
      ]);
      if (!subTodo || !parent || !project || !label) {
        return null;
      }
      const renamed = subTodo.taskName !== taskName;
      await ctx.db.patch(taskId, {
        taskName,
        description,
        priority,
        dueDate,
        projectId,
        parentId,
        labelId,
      });
      if (renamed) {
        await scheduleTitleEmbeddingRefresh(ctx, userId, "subtask", taskId);
      }
      return taskId;
    } catch (err) {
      console.log("Error occurred during updateSubTodo mutation", err);

      return null;
    }
  },
});

export const createSubTodoAndEmbeddings = action({
  args: {
    taskName: v.string(),
    description: v.optional(v.string()),
    priority: v.number(),
    dueDate: v.number(),
    projectId: v.id("projects"),
    labelId: v.id("labels"),
    parentId: v.id("todos"),
  },
  handler: async (
    ctx,
    { taskName, description, priority, dueDate, projectId, labelId, parentId },
  ) => {
    const userId = await getAuthUserId(ctx);
    let embedding: number[] | undefined;
    if (userId) {
      const limited = await checkRateLimit(ctx, userId);
      if (!limited) {
        embedding = await trackedEmbed(
          ctx,
          { userId, feature: "embedding" },
          taskName,
        );
      }
    }
    await ctx.runMutation(api.queries.subTodos.createASubTodo, {
      taskName,
      description,
      priority,
      dueDate,
      projectId,
      labelId,
      parentId,
      embedding,
    });
  },
});

export const completedSubTodos = query({
  args: {
    parentId: v.id("todos"),
  },
  handler: async (ctx, { parentId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId) {
      const todos = await ctx.db
        .query("subTodos")
        .filter((q) => q.eq(q.field("userId"), userId))
        .filter((q) => q.eq(q.field("parentId"), parentId))
        .filter((q) => q.eq(q.field("isCompleted"), true))
        .collect();

      return todos;
    }
    return [];
  },
});

export const inCompleteSubTodos = query({
  args: {
    parentId: v.id("todos"),
  },
  handler: async (ctx, { parentId }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return [];
    }
    return await ctx.db
      .query("subTodos")
      .filter((q) => q.eq(q.field("userId"), userId))
      .filter((q) => q.eq(q.field("parentId"), parentId))
      .filter((q) => q.eq(q.field("isCompleted"), false))
      .collect();
  },
});

export const deleteASubTodo = mutation({
  args: {
    taskId: v.id("subTodos"),
  },
  handler: async (ctx, { taskId }) => {
    try {
      const userId = await getAuthUserId(ctx);
      if (!userId) {
        return null;
      }
      const subTodo = await getOwnedSubTodo(ctx, taskId, userId);
      if (!subTodo) {
        return null;
      }
      await ctx.db.delete(taskId);
      // Return the id so callers can tell success (id) from failure (null).
      return taskId;
    } catch (err) {
      console.log("Error occurred during deleteASubTodo mutation", err);

      return null;
    }
  },
});
