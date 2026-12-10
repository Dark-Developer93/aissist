import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { internal } from "../_generated/api";
import { isOwnedBy } from "./assistant/validation";

/**
 * Deletes every sub-todo under `parentId` that belongs to `userId`.
 * Used when deleting a parent task (and when wiping a project).
 */
export async function deleteOwnedSubTodosForParent(
  ctx: MutationCtx,
  parentId: Id<"todos">,
  userId: Id<"users">,
): Promise<number> {
  const subtasks = await ctx.db
    .query("subTodos")
    .filter((q) => q.eq(q.field("parentId"), parentId))
    .collect();
  let deleted = 0;
  for (const sub of subtasks) {
    if (!isOwnedBy(sub, userId)) continue;
    // eslint-disable-next-line no-await-in-loop
    await ctx.db.delete(sub._id);
    deleted += 1;
  }
  return deleted;
}

/**
 * Deletes owned sub-todos that still point at a project (orphans after
 * parent cleanup, or rows never linked cleanly).
 */
export async function deleteOwnedSubTodosForProject(
  ctx: MutationCtx,
  projectId: Id<"projects">,
  userId: Id<"users">,
): Promise<number> {
  const subtasks = await ctx.db
    .query("subTodos")
    .filter((q) => q.eq(q.field("projectId"), projectId))
    .collect();
  let deleted = 0;
  for (const sub of subtasks) {
    if (!isOwnedBy(sub, userId)) continue;
    // eslint-disable-next-line no-await-in-loop
    await ctx.db.delete(sub._id);
    deleted += 1;
  }
  return deleted;
}

/** Schedules a background re-embed after a title rename. */
export async function scheduleTitleEmbeddingRefresh(
  ctx: MutationCtx,
  userId: Id<"users">,
  target: "task" | "subtask",
  id: string,
): Promise<void> {
  await ctx.scheduler.runAfter(0, internal.assistant.embeddings.refreshEmbedding, {
    userId,
    target,
    id,
  });
}
