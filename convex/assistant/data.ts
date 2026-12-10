import { v } from "convex/values";

import type { Doc, Id } from "../_generated/dataModel";
import { internalQuery, type QueryCtx } from "../_generated/server";
import { dayBounds, dueDateToIsoDate } from "../lib/dates";
import { proposalValidator, targetValidator } from "../lib/assistant/proposal";
import {
  checkProposal,
  describeProposal,
  isOwnedBy,
  loadOwnedTask,
  priorityLabel,
} from "../lib/assistant/validation";
import type { SourceRef } from "../lib/assistant/protocol";

// Read side of the assistant. Every function here is internal (not
// callable from the browser) and takes the user id the HTTP action got
// from the verified Convex auth token; every result is filtered to it.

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
        id: p._id,
        name: p.name,
        shared: p.type === "system",
      })),
      labels: labels.map((l) => ({
        id: l._id,
        name: l.name,
        shared: l.type === "system",
      })),
    };
  },
});

function summarize(
  doc: Doc<"todos"> | Doc<"subTodos">,
  projectNames: Map<string, string>,
  tzOffsetMinutes: number,
) {
  return {
    id: doc._id,
    target: "parentId" in doc ? ("subtask" as const) : ("task" as const),
    title: doc.taskName,
    description: doc.description ? doc.description.slice(0, 280) : undefined,
    due: dueDateToIsoDate(doc.dueDate, tzOffsetMinutes),
    priority: priorityLabel(doc.priority),
    project: projectNames.get(doc.projectId) ?? "Unknown",
    projectId: doc.projectId,
    completed: doc.isCompleted,
    parentId: "parentId" in doc ? doc.parentId : undefined,
  };
}

export const listTasks = internalQuery({
  args: {
    userId: v.id("users"),
    scope: v.union(
      v.literal("open"),
      v.literal("today"),
      v.literal("overdue"),
      v.literal("upcoming"),
      v.literal("completed"),
      v.literal("all"),
    ),
    projectId: v.optional(v.string()),
    limit: v.number(),
    nowMs: v.number(),
    tzOffsetMinutes: v.number(),
  },
  handler: async (
    ctx,
    { userId, scope, projectId, limit, nowMs, tzOffsetMinutes },
  ) => {
    const [todos, projects] = await Promise.all([
      ctx.db
        .query("todos")
        .filter((q) => q.eq(q.field("userId"), userId))
        .collect(),
      userProjects(ctx, userId),
    ]);
    const projectNames = new Map(
      projects.map((p) => [p._id as string, p.name]),
    );
    const { start, end } = dayBounds(nowMs, tzOffsetMinutes);
    const matches = todos
      .filter((todo) => !projectId || todo.projectId === projectId)
      .filter((todo) => {
        switch (scope) {
          case "open":
            return !todo.isCompleted;
          case "today":
            return todo.dueDate >= start && todo.dueDate < end;
          case "overdue":
            return !todo.isCompleted && todo.dueDate < start;
          case "upcoming":
            return !todo.isCompleted && todo.dueDate >= end;
          case "completed":
            return todo.isCompleted;
          default:
            return true;
        }
      })
      .sort((a, b) => a.dueDate - b.dueDate);
    return {
      total: matches.length,
      tasks: matches
        .slice(0, Math.min(Math.max(limit, 1), 50))
        .map((todo) => summarize(todo, projectNames, tzOffsetMinutes)),
    };
  },
});

export const getTask = internalQuery({
  args: {
    userId: v.id("users"),
    target: targetValidator,
    taskId: v.string(),
    tzOffsetMinutes: v.number(),
  },
  handler: async (ctx, { userId, target, taskId, tzOffsetMinutes }) => {
    const loaded = await loadOwnedTask(ctx.db, userId, target, taskId);
    if (!loaded.ok) return { error: loaded.error };
    const projects = await userProjects(ctx, userId);
    const projectNames = new Map(
      projects.map((p) => [p._id as string, p.name]),
    );
    const { doc } = loaded.value;
    if (loaded.value.target === "subtask") {
      return {
        task: summarize(doc, projectNames, tzOffsetMinutes),
        subtasks: [],
      };
    }
    const subtasks = await ctx.db
      .query("subTodos")
      .filter((q) =>
        q.and(
          q.eq(q.field("userId"), userId),
          q.eq(q.field("parentId"), doc._id),
        ),
      )
      .collect();
    return {
      task: summarize(doc, projectNames, tzOffsetMinutes),
      subtasks: subtasks.map((s) =>
        summarize(s, projectNames, tzOffsetMinutes),
      ),
    };
  },
});

/**
 * Loads vector-search hits for the signed-in user, dropping anything that
 * isn't theirs (the vector index is already filtered by userId; this is
 * defense in depth). Keeps the order of `hits`.
 */
export const getRetrievedDocs = internalQuery({
  args: {
    userId: v.id("users"),
    hits: v.array(
      v.object({
        table: v.union(v.literal("todos"), v.literal("subTodos")),
        id: v.string(),
        score: v.number(),
      }),
    ),
  },
  handler: async (ctx, { userId, hits }) => {
    const docs: (Omit<SourceRef, "index" | "cited"> & {
      description?: string;
      priority: number;
      projectName: string;
    })[] = [];
    const projects = await userProjects(ctx, userId);
    const projectNames = new Map(
      projects.map((p) => [p._id as string, p.name]),
    );
    for (const hit of hits) {
      if (hit.table === "todos") {
        const id = ctx.db.normalizeId("todos", hit.id);
        // eslint-disable-next-line no-await-in-loop
        const doc = id ? await ctx.db.get(id) : null;
        if (doc && isOwnedBy(doc, userId)) {
          docs.push({
            id: doc._id,
            target: "task",
            title: doc.taskName,
            description: doc.description,
            projectId: doc.projectId,
            projectName: projectNames.get(doc.projectId) ?? "Unknown",
            dueDate: doc.dueDate,
            priority: doc.priority,
            isCompleted: doc.isCompleted,
            score: hit.score,
          });
        }
      } else {
        const id = ctx.db.normalizeId("subTodos", hit.id);
        // eslint-disable-next-line no-await-in-loop
        const doc = id ? await ctx.db.get(id) : null;
        // eslint-disable-next-line no-await-in-loop
        const parent = doc ? await ctx.db.get(doc.parentId) : null;
        if (doc && isOwnedBy(doc, userId)) {
          docs.push({
            id: doc._id,
            target: "subtask",
            title: doc.taskName,
            description: doc.description,
            projectId: doc.projectId,
            projectName: projectNames.get(doc.projectId) ?? "Unknown",
            parentId: doc.parentId,
            parentTitle:
              parent && isOwnedBy(parent, userId) ? parent.taskName : undefined,
            dueDate: doc.dueDate,
            priority: doc.priority,
            isCompleted: doc.isCompleted,
            score: hit.score,
          });
        }
      }
    }
    return docs;
  },
});

/**
 * Checks a proposed write against the user's data and describes it for
 * the confirmation card. Nothing is written here.
 */
export const previewProposal = internalQuery({
  args: {
    userId: v.id("users"),
    proposal: proposalValidator,
    tzOffsetMinutes: v.number(),
  },
  handler: async (ctx, { userId, proposal, tzOffsetMinutes }) => {
    const checked = await checkProposal(ctx.db, userId, proposal);
    if (!checked.ok) {
      return { ok: false as const, error: checked.error };
    }
    let subtaskCount = 0;
    if (
      checked.value.action === "delete_task" &&
      checked.value.task.target === "task"
    ) {
      const parentId = checked.value.task.doc._id;
      subtaskCount = (
        await ctx.db
          .query("subTodos")
          .filter((q) =>
            q.and(
              q.eq(q.field("userId"), userId),
              q.eq(q.field("parentId"), parentId),
            ),
          )
          .collect()
      ).length;
    }
    return {
      ok: true as const,
      card: describeProposal(checked.value, tzOffsetMinutes, { subtaskCount }),
    };
  },
});

/** Title of a task/sub-task for re-embedding, only if it is the user's. */
export const getForEmbedding = internalQuery({
  args: {
    userId: v.id("users"),
    target: targetValidator,
    id: v.string(),
  },
  handler: async (ctx, { userId, target, id }) => {
    const loaded = await loadOwnedTask(ctx.db, userId, target, id);
    return loaded.ok ? loaded.value.doc.taskName : null;
  },
});
