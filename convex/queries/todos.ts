import { v } from "convex/values";

import { mutation, query, action } from "../_generated/server";
import { api } from "../_generated/api";
import { checkRateLimit, trackedEmbed } from "../lib/aiTracking";
import {
  groupUpcomingTodos,
  resolveTodayBounds,
} from "../lib/dates";
import {
  getAuthUserId,
  getOwnedTodo,
  getReadableLabel,
  getReadableProject,
} from "../lib/ownership";
import { sortByPlanOrder } from "../lib/smart/planOrder";
import {
  deleteOwnedSubTodosForParent,
  scheduleTitleEmbeddingRefresh,
} from "../lib/taskLifecycle";
import { hasNoDueDate, isHighPriority } from "../lib/todoFilters";

export const get = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return [];
    }
    return (
      (await ctx.db
        .query("todos")
        .filter((q) => q.eq(q.field("userId"), userId))
        .collect()) || []
    );
  },
});

export const getCompletedTodosByProjectId = query({
  args: {
    projectId: v.id("projects"),
  },
  handler: async (ctx, { projectId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId) {
      return await ctx.db
        .query("todos")
        .filter((q) => q.eq(q.field("userId"), userId))
        .filter((q) => q.eq(q.field("projectId"), projectId))
        .filter((q) => q.eq(q.field("isCompleted"), true))
        .collect();
    }
    return [];
  },
});

export const getTodosByProjectId = query({
  args: {
    projectId: v.id("projects"),
  },
  handler: async (ctx, { projectId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId) {
      return await ctx.db
        .query("todos")
        .filter((q) => q.eq(q.field("userId"), userId))
        .filter((q) => q.eq(q.field("projectId"), projectId))
        .collect();
    }
    return [];
  },
});

export const getInCompleteTodosByProjectId = query({
  args: {
    projectId: v.id("projects"),
  },
  handler: async (ctx, { projectId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId) {
      return await ctx.db
        .query("todos")
        .filter((q) => q.eq(q.field("userId"), userId))
        .filter((q) => q.eq(q.field("projectId"), projectId))
        .filter((q) => q.eq(q.field("isCompleted"), false))
        .collect();
    }
    return [];
  },
});

export const getTodosTotalByProjectId = query({
  args: {
    projectId: v.id("projects"),
  },
  handler: async (ctx, { projectId }) => {
    const userId = await getAuthUserId(ctx);
    if (userId) {
      const todos = await ctx.db
        .query("todos")
        .filter((q) => q.eq(q.field("userId"), userId))
        .filter((q) => q.eq(q.field("projectId"), projectId))
        .filter((q) => q.eq(q.field("isCompleted"), true))
        .collect();

      return todos?.length || 0;
    }
    return 0;
  },
});

export const getInCompleteTodosByLabelId = query({
  args: {
    labelId: v.id("labels"),
  },
  handler: async (ctx, { labelId }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return [];
    }
    const label = await getReadableLabel(ctx, labelId, userId);
    if (!label) {
      return [];
    }
    return await ctx.db
      .query("todos")
      .filter((q) => q.eq(q.field("userId"), userId))
      .filter((q) => q.eq(q.field("labelId"), labelId))
      .filter((q) => q.eq(q.field("isCompleted"), false))
      .collect();
  },
});

export const getCompletedTodosByLabelId = query({
  args: {
    labelId: v.id("labels"),
  },
  handler: async (ctx, { labelId }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return [];
    }
    const label = await getReadableLabel(ctx, labelId, userId);
    if (!label) {
      return [];
    }
    return await ctx.db
      .query("todos")
      .filter((q) => q.eq(q.field("userId"), userId))
      .filter((q) => q.eq(q.field("labelId"), labelId))
      .filter((q) => q.eq(q.field("isCompleted"), true))
      .collect();
  },
});

export const getTodosByLabelId = query({
  args: {
    labelId: v.id("labels"),
  },
  handler: async (ctx, { labelId }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return [];
    }
    const label = await getReadableLabel(ctx, labelId, userId);
    if (!label) {
      return [];
    }
    return await ctx.db
      .query("todos")
      .filter((q) => q.eq(q.field("userId"), userId))
      .filter((q) => q.eq(q.field("labelId"), labelId))
      .collect();
  },
});

/** Open-task counts keyed by label id for the Filters & Labels list. */
export const getOpenTodoCountsByLabel = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return {} as Record<string, number>;
    }
    const todos = await ctx.db
      .query("todos")
      .filter((q) => q.eq(q.field("userId"), userId))
      .filter((q) => q.eq(q.field("isCompleted"), false))
      .collect();

    const counts: Record<string, number> = {};
    for (const todo of todos) {
      const key = todo.labelId;
      counts[key] = (counts[key] ?? 0) + 1;
    }
    return counts;
  },
});

export const todayTodos = query({
  args: {
    // Optional so a Convex deploy stays safe for old frontends that omit it.
    tzOffsetMinutes: v.optional(v.number()),
  },
  handler: async (ctx, { tzOffsetMinutes }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return [];
    }

    const { start, end, inclusiveEnd } = resolveTodayBounds(
      Date.now(),
      tzOffsetMinutes,
    );
    const todos = await ctx.db
      .query("todos")
      .filter((q) => q.eq(q.field("userId"), userId))
      .filter((q) =>
        inclusiveEnd
          ? q.and(
              q.gte(q.field("dueDate"), start),
              q.lte(q.field("dueDate"), end),
            )
          : q.and(
              q.gte(q.field("dueDate"), start),
              q.lt(q.field("dueDate"), end),
            ),
      )
      .collect();
    // Planned tasks first (planOrder), otherwise dueDate / insertion order.
    return sortByPlanOrder(todos);
  },
});

export const overdueTodos = query({
  args: {
    tzOffsetMinutes: v.optional(v.number()),
  },
  handler: async (ctx, { tzOffsetMinutes }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return [];
    }

    const { start } = resolveTodayBounds(Date.now(), tzOffsetMinutes);
    return await ctx.db
      .query("todos")
      .filter((q) => q.eq(q.field("userId"), userId))
      .filter((q) => q.lt(q.field("dueDate"), start))
      .collect();
  },
});

export const highPriorityTodos = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return [];
    }
    const todos = await ctx.db
      .query("todos")
      .filter((q) => q.eq(q.field("userId"), userId))
      .filter((q) => q.eq(q.field("isCompleted"), false))
      .collect();
    return todos.filter((todo) => isHighPriority(todo.priority));
  },
});

/**
 * Open tasks without a due date. The schema currently requires `dueDate`,
 * so this returns an empty list until undated tasks are supported.
 */
export const noDueDateTodos = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return [];
    }
    const todos = await ctx.db
      .query("todos")
      .filter((q) => q.eq(q.field("userId"), userId))
      .filter((q) => q.eq(q.field("isCompleted"), false))
      .collect();
    return todos.filter((todo) => hasNoDueDate(todo.dueDate));
  },
});

export const completedTodos = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return [];
    }
    return (
      (await ctx.db
        .query("todos")
        .filter((q) => q.eq(q.field("userId"), userId))
        .filter((q) => q.eq(q.field("isCompleted"), true))
        .collect()) || []
    );
  },
});

export const inCompleteTodos = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return [];
    }
    return (
      (await ctx.db
        .query("todos")
        .filter((q) => q.eq(q.field("userId"), userId))
        .filter((q) => q.eq(q.field("isCompleted"), false))
        .collect()) || []
    );
  },
});

export const totalTodos = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return 0;
    }
    const todos = await ctx.db
      .query("todos")
      .filter((q) => q.eq(q.field("userId"), userId))
      .filter((q) => q.eq(q.field("isCompleted"), true))
      .collect();

    return todos.length || 0;
  },
});

export const checkATodo = mutation({
  args: { taskId: v.id("todos") },
  handler: async (ctx, { taskId }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return null;
    }
    const todo = await getOwnedTodo(ctx, taskId, userId);
    if (!todo) {
      return null;
    }
    await ctx.db.patch(taskId, { isCompleted: true });
    return taskId;
  },
});

export const unCheckATodo = mutation({
  args: { taskId: v.id("todos") },
  handler: async (ctx, { taskId }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return null;
    }
    const todo = await getOwnedTodo(ctx, taskId, userId);
    if (!todo) {
      return null;
    }
    await ctx.db.patch(taskId, { isCompleted: false });
    return taskId;
  },
});

export const createATodo = mutation({
  args: {
    taskName: v.string(),
    description: v.optional(v.string()),
    priority: v.number(),
    dueDate: v.number(),
    projectId: v.id("projects"),
    labelId: v.id("labels"),
    embedding: v.optional(v.array(v.float64())),
  },
  handler: async (
    ctx,
    { taskName, description, priority, dueDate, projectId, labelId, embedding },
  ) => {
    try {
      const userId = await getAuthUserId(ctx);
      if (!userId) {
        return null;
      }
      const [project, label] = await Promise.all([
        getReadableProject(ctx, projectId, userId),
        getReadableLabel(ctx, labelId, userId),
      ]);
      if (!project || !label) {
        return null;
      }
      const newTaskId = await ctx.db.insert("todos", {
        userId,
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
      console.log("Error occurred during createATodo mutation", err);

      return null;
    }
  },
});

export const updateTodo = mutation({
  args: {
    taskId: v.id("todos"),
    taskName: v.string(),
    description: v.optional(v.string()),
    priority: v.number(),
    dueDate: v.number(),
    projectId: v.id("projects"),
    labelId: v.id("labels"),
  },
  handler: async (
    ctx,
    { taskId, taskName, description, priority, dueDate, projectId, labelId },
  ) => {
    try {
      const userId = await getAuthUserId(ctx);
      if (!userId) {
        return null;
      }
      const todo = await getOwnedTodo(ctx, taskId, userId);
      if (!todo) {
        return null;
      }
      const [project, label] = await Promise.all([
        getReadableProject(ctx, projectId, userId),
        getReadableLabel(ctx, labelId, userId),
      ]);
      if (!project || !label) {
        return null;
      }
      const renamed = todo.taskName !== taskName;
      await ctx.db.patch(taskId, {
        taskName,
        description,
        priority,
        dueDate,
        projectId,
        labelId,
      });
      if (renamed) {
        await scheduleTitleEmbeddingRefresh(ctx, userId, "task", taskId);
      }
      return taskId;
    } catch (err) {
      console.log("Error occurred during updateTodo mutation", err);

      return null;
    }
  },
});

export const createTodoAndEmbeddings = action({
  args: {
    taskName: v.string(),
    description: v.optional(v.string()),
    priority: v.number(),
    dueDate: v.number(),
    projectId: v.id("projects"),
    labelId: v.id("labels"),
  },
  handler: async (
    ctx,
    { taskName, description, priority, dueDate, projectId, labelId },
  ) => {
    const userId = await getAuthUserId(ctx);
    // Soft-skip the embedding when over the shared Gemini budget so the
    // task still saves; search will pick it up after a later refresh.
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
    await ctx.runMutation(api.queries.todos.createATodo, {
      taskName,
      description,
      priority,
      dueDate,
      projectId,
      labelId,
      embedding,
    });
  },
});

export const groupTodosByDate = query({
  args: {
    tzOffsetMinutes: v.optional(v.number()),
  },
  handler: async (ctx, { tzOffsetMinutes }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return {};
    }

    const todos = await ctx.db
      .query("todos")
      .filter((q) => q.eq(q.field("userId"), userId))
      .collect();

    return groupUpcomingTodos(todos, Date.now(), tzOffsetMinutes);
  },
});

export const getTodosByIds = query({
  args: {
    ids: v.array(v.id("todos")),
  },
  handler: async (ctx, { ids }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return [];
    }

    const docs = await Promise.all(ids.map((id) => ctx.db.get(id)));
    return docs.filter(
      (doc): doc is NonNullable<typeof doc> =>
        doc !== null && doc.userId === userId,
    );
  },
});

export const deleteATodo = mutation({
  args: {
    taskId: v.id("todos"),
  },
  handler: async (ctx, { taskId }) => {
    try {
      const userId = await getAuthUserId(ctx);
      if (!userId) {
        return null;
      }
      const todo = await getOwnedTodo(ctx, taskId, userId);
      if (!todo) {
        return null;
      }
      await deleteOwnedSubTodosForParent(ctx, taskId, userId);
      await ctx.db.delete(taskId);
      // db.delete resolves to undefined (null over the wire), so return
      // the id to let callers tell success from failure.
      return taskId;
    } catch (err) {
      console.log("Error occurred during deleteATodo mutation", err);

      return null;
    }
  },
});
