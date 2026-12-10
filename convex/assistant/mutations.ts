import { v } from "convex/values";

import { internal } from "../_generated/api";
import type { Doc, Id } from "../_generated/dataModel";
import {
  internalMutation,
  mutation,
  type MutationCtx,
} from "../_generated/server";
import { handleUserId } from "../auth";
import { isValidEmbedding } from "../lib/gemini";
import {
  DEFAULT_LABEL_NAME,
  DEFAULT_PROJECT_NAME,
  findSystemLabel,
  findSystemProject,
} from "../lib/systemData";
import {
  proposalValidator,
  targetValidator,
  type ApplyResult,
  type TaskTarget,
} from "../lib/assistant/proposal";
import { checkProposal, isOwnedBy } from "../lib/assistant/validation";

// Write side of the AI features. These are the only paths through which
// the assistant or capture flow changes data, and they only run when the
// user clicks confirm. Each one re-validates the input and ownership
// inside the transaction, so a stale or forged proposal is rejected.

const MAX_CAPTURED_TASKS = 20;
const EMBED_STAGGER_MS = 1500;

async function defaults(ctx: MutationCtx): Promise<{
  project: Doc<"projects">;
  label: Doc<"labels">;
}> {
  const [project, label] = await Promise.all([
    findSystemProject(ctx, DEFAULT_PROJECT_NAME),
    findSystemLabel(ctx, DEFAULT_LABEL_NAME),
  ]);
  if (!project || !label) {
    throw new Error("The default project or label is missing");
  }
  return { project, label };
}

async function scheduleEmbedding(
  ctx: MutationCtx,
  userId: Id<"users">,
  target: TaskTarget,
  id: string,
  delayMs = 0,
) {
  await ctx.scheduler.runAfter(
    delayMs,
    internal.assistant.embeddings.refreshEmbedding,
    { userId, target, id },
  );
}

export const applyProposal = mutation({
  args: { proposal: proposalValidator },
  handler: async (ctx, { proposal }): Promise<ApplyResult> => {
    const userId = await handleUserId(ctx);
    if (!userId) {
      return { ok: false, error: "You need to be signed in." };
    }
    const checked = await checkProposal(ctx.db, userId, proposal);
    if (!checked.ok) {
      return { ok: false, error: checked.error };
    }
    const plan = checked.value;

    switch (plan.action) {
      case "create_task": {
        const fallback =
          plan.project && plan.label ? null : await defaults(ctx);
        const id = await ctx.db.insert("todos", {
          userId,
          taskName: plan.proposal.title.trim(),
          description: plan.proposal.description,
          dueDate: plan.proposal.dueDate,
          priority: plan.proposal.priority,
          projectId: plan.project?._id ?? fallback!.project._id,
          labelId: plan.label?._id ?? fallback!.label._id,
          isCompleted: false,
        });
        await scheduleEmbedding(ctx, userId, "task", id);
        return { ok: true, message: "Task created." };
      }
      case "create_subtask": {
        const { parent } = plan;
        const id = await ctx.db.insert("subTodos", {
          userId,
          parentId: parent._id,
          projectId: parent.projectId,
          labelId: parent.labelId,
          taskName: plan.proposal.title.trim(),
          description: plan.proposal.description,
          dueDate: plan.proposal.dueDate,
          priority: plan.proposal.priority,
          isCompleted: false,
        });
        await scheduleEmbedding(ctx, userId, "subtask", id);
        return { ok: true, message: "Sub-task added." };
      }
      case "update_task": {
        const { changes } = plan.proposal;
        const patch: Partial<
          Pick<
            Doc<"todos">,
            | "taskName"
            | "description"
            | "dueDate"
            | "priority"
            | "projectId"
            | "labelId"
          >
        > = {};
        if (changes.title !== undefined) patch.taskName = changes.title.trim();
        if (changes.description !== undefined)
          patch.description = changes.description;
        if (changes.dueDate !== undefined) patch.dueDate = changes.dueDate;
        if (changes.priority !== undefined) patch.priority = changes.priority;
        if (plan.project) patch.projectId = plan.project._id;
        if (plan.label) patch.labelId = plan.label._id;
        if (plan.task.target === "task") {
          await ctx.db.patch(plan.task.doc._id, patch);
          // Keep sub-tasks in the same project as their parent.
          if (plan.project) {
            const subtasks = await ctx.db
              .query("subTodos")
              .filter((q) => q.eq(q.field("parentId"), plan.task.doc._id))
              .collect();
            await Promise.all(
              subtasks
                .filter((sub) => isOwnedBy(sub, userId))
                .map((sub) =>
                  ctx.db.patch(sub._id, { projectId: plan.project!._id }),
                ),
            );
          }
        } else {
          const { projectId: _p, labelId: _l, ...subPatch } = patch;
          await ctx.db.patch(plan.task.doc._id, subPatch);
        }
        if (changes.title !== undefined) {
          await scheduleEmbedding(
            ctx,
            userId,
            plan.task.target,
            plan.task.doc._id,
          );
        }
        return { ok: true, message: "Changes saved." };
      }
      case "set_completed": {
        await ctx.db.patch(plan.task.doc._id, {
          isCompleted: plan.proposal.completed,
        });
        return {
          ok: true,
          message: plan.proposal.completed ? "Marked as done." : "Reopened.",
        };
      }
      case "delete_task": {
        if (plan.task.target === "task") {
          const parentId = plan.task.doc._id;
          const subtasks = await ctx.db
            .query("subTodos")
            .filter((q) => q.eq(q.field("parentId"), parentId))
            .collect();
          await Promise.all(
            subtasks
              .filter((sub) => isOwnedBy(sub, userId))
              .map((sub) => ctx.db.delete(sub._id)),
          );
          await ctx.db.delete(parentId);
        } else {
          await ctx.db.delete(plan.task.doc._id);
        }
        return { ok: true, message: "Deleted." };
      }
      default: {
        const exhaustive: never = plan;
        throw new Error(`Unknown action ${JSON.stringify(exhaustive)}`);
      }
    }
  },
});

/** Creates the tasks the user kept from a voice note or photo. */
export const createCapturedTasks = mutation({
  args: {
    tasks: v.array(
      v.object({
        title: v.string(),
        description: v.optional(v.string()),
        dueDate: v.number(),
        priority: v.number(),
        projectId: v.optional(v.string()),
      }),
    ),
  },
  handler: async (
    ctx,
    { tasks },
  ): Promise<{ ok: true; created: number } | { ok: false; error: string }> => {
    const userId = await handleUserId(ctx);
    if (!userId) {
      return { ok: false, error: "You need to be signed in." };
    }
    if (tasks.length === 0 || tasks.length > MAX_CAPTURED_TASKS) {
      return {
        ok: false,
        error: `Pick between 1 and ${MAX_CAPTURED_TASKS} tasks.`,
      };
    }
    // Validate everything first so a bad row doesn't leave half the
    // batch created.
    const plans = [];
    for (const [index, task] of tasks.entries()) {
      // eslint-disable-next-line no-await-in-loop
      const checked = await checkProposal(ctx.db, userId, {
        action: "create_task",
        ...task,
      });
      if (!checked.ok) {
        return { ok: false, error: `Task ${index + 1}: ${checked.error}` };
      }
      if (checked.value.action !== "create_task") {
        return { ok: false, error: "Invalid task." };
      }
      plans.push(checked.value);
    }
    const fallback = await defaults(ctx);
    for (const [index, plan] of plans.entries()) {
      // eslint-disable-next-line no-await-in-loop
      const id = await ctx.db.insert("todos", {
        userId,
        taskName: plan.proposal.title.trim(),
        description: plan.proposal.description,
        dueDate: plan.proposal.dueDate,
        priority: plan.proposal.priority,
        projectId: plan.project?._id ?? fallback.project._id,
        labelId: fallback.label._id,
        isCompleted: false,
      });
      // Spread the embedding calls out to stay under free-tier limits.
      // eslint-disable-next-line no-await-in-loop
      await scheduleEmbedding(
        ctx,
        userId,
        "task",
        id,
        index * EMBED_STAGGER_MS,
      );
    }
    return { ok: true, created: plans.length };
  },
});

/** Stores a fresh embedding unless the task was renamed meanwhile. */
export const saveEmbedding = internalMutation({
  args: {
    userId: v.id("users"),
    target: targetValidator,
    id: v.string(),
    expectedTitle: v.string(),
    embedding: v.array(v.float64()),
  },
  handler: async (ctx, { userId, target, id, expectedTitle, embedding }) => {
    if (!isValidEmbedding(embedding)) return;
    if (target === "task") {
      const docId = ctx.db.normalizeId("todos", id);
      const doc = docId ? await ctx.db.get(docId) : null;
      if (doc && isOwnedBy(doc, userId) && doc.taskName === expectedTitle) {
        await ctx.db.patch(doc._id, { embedding });
      }
      return;
    }
    const docId = ctx.db.normalizeId("subTodos", id);
    const doc = docId ? await ctx.db.get(docId) : null;
    if (doc && isOwnedBy(doc, userId) && doc.taskName === expectedTitle) {
      await ctx.db.patch(doc._id, { embedding });
    }
  },
});
