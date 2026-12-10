import { v } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import { internalQuery, type QueryCtx } from "../_generated/server";
import { isOwnedBy } from "../lib/assistant/validation";

type UserId = Id<"users">;

async function userProjects(ctx: QueryCtx, userId: UserId) {
  const [own, system] = await Promise.all([
    ctx.db
      .query("projects")
      .filter((q) => q.eq(q.field("userId"), userId))
      .collect(),
    ctx.db
      .query("projects")
      .filter((q) => q.eq(q.field("type"), "system"))
      .collect(),
  ]);
  return [...system, ...own];
}

async function userLabels(ctx: QueryCtx, userId: UserId) {
  const [own, system] = await Promise.all([
    ctx.db
      .query("labels")
      .filter((q) => q.eq(q.field("userId"), userId))
      .collect(),
    ctx.db
      .query("labels")
      .filter((q) => q.eq(q.field("type"), "system"))
      .collect(),
  ]);
  return [...system, ...own];
}

export const listProjectsAndLabels = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const [projects, labels] = await Promise.all([
      userProjects(ctx, userId),
      userLabels(ctx, userId),
    ]);
    return {
      projects: projects.map((p) => ({
        id: p._id as string,
        name: p.name,
      })),
      labels: labels.map((l) => ({
        id: l._id as string,
        name: l.name,
      })),
    };
  },
});

export const listOpenTodos = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const [todos, projects] = await Promise.all([
      ctx.db
        .query("todos")
        .filter((q) => q.eq(q.field("userId"), userId))
        .filter((q) => q.eq(q.field("isCompleted"), false))
        .collect(),
      userProjects(ctx, userId),
    ]);
    const names = new Map(projects.map((p) => [p._id as string, p.name]));
    return todos.map((todo) => ({
      id: todo._id as string,
      title: todo.taskName,
      dueDate: todo.dueDate,
      priority: todo.priority,
      isCompleted: todo.isCompleted,
      projectId: todo.projectId as string,
      labelId: todo.labelId as string,
      projectName: names.get(todo.projectId as string),
    }));
  },
});

export const listAllTodosForReview = internalQuery({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const [todos, projects] = await Promise.all([
      ctx.db
        .query("todos")
        .filter((q) => q.eq(q.field("userId"), userId))
        .collect(),
      userProjects(ctx, userId),
    ]);
    const names = new Map(projects.map((p) => [p._id as string, p.name]));
    return todos.map((todo: Doc<"todos">) => ({
      id: todo._id as string,
      title: todo.taskName,
      dueDate: todo.dueDate,
      priority: todo.priority,
      isCompleted: todo.isCompleted,
      createdAt: todo._creationTime,
      projectName: names.get(todo.projectId as string),
    }));
  },
});

export const getTodosByIds = internalQuery({
  args: {
    userId: v.id("users"),
    ids: v.array(v.string()),
  },
  handler: async (ctx, { userId, ids }) => {
    const docs: Doc<"todos">[] = [];
    for (const raw of ids) {
      const id = ctx.db.normalizeId("todos", raw);
      if (!id) continue;
      // eslint-disable-next-line no-await-in-loop
      const doc = await ctx.db.get(id);
      if (doc && isOwnedBy(doc, userId)) {
        docs.push(doc);
      }
    }
    return docs.map((todo) => ({
      id: todo._id as string,
      title: todo.taskName,
      dueDate: todo.dueDate,
      priority: todo.priority,
      isCompleted: todo.isCompleted,
      projectId: todo.projectId as string,
      labelId: todo.labelId as string,
    }));
  },
});
