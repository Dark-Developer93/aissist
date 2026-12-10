import type { Auth } from "convex/server";

import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { handleUserId } from "../auth";
import { isAssignable, isOwnedBy } from "./assistant/validation";

export { isAssignable, isOwnedBy };

type DbCtx = QueryCtx | MutationCtx;

/** Signed-in user id, or null for anonymous requests. */
export async function getAuthUserId(ctx: { auth: Auth }) {
  return handleUserId(ctx);
}

/** Todo the caller owns, or null. */
export async function getOwnedTodo(
  ctx: DbCtx,
  taskId: Id<"todos">,
  userId: Id<"users">,
): Promise<Doc<"todos"> | null> {
  const doc = await ctx.db.get(taskId);
  return isOwnedBy(doc, userId) ? doc : null;
}

/** Sub-todo the caller owns, or null. */
export async function getOwnedSubTodo(
  ctx: DbCtx,
  taskId: Id<"subTodos">,
  userId: Id<"users">,
): Promise<Doc<"subTodos"> | null> {
  const doc = await ctx.db.get(taskId);
  return isOwnedBy(doc, userId) ? doc : null;
}

/**
 * Project the caller may read: their own row, or a shared system project.
 * Returns null when signed out, missing, or owned by someone else.
 */
export async function getReadableProject(
  ctx: DbCtx,
  projectId: Id<"projects">,
  userId: Id<"users">,
): Promise<Doc<"projects"> | null> {
  const doc = await ctx.db.get(projectId);
  return isAssignable(doc, userId) ? doc : null;
}

/**
 * Label the caller may read: their own row, or a shared system label.
 * Returns null when signed out, missing, or owned by someone else.
 */
export async function getReadableLabel(
  ctx: DbCtx,
  labelId: Id<"labels">,
  userId: Id<"users">,
): Promise<Doc<"labels"> | null> {
  const doc = await ctx.db.get(labelId);
  return isAssignable(doc, userId) ? doc : null;
}

/** User-owned project only (not system). Used before delete. */
export async function getOwnedUserProject(
  ctx: DbCtx,
  projectId: Id<"projects">,
  userId: Id<"users">,
): Promise<Doc<"projects"> | null> {
  const doc = await ctx.db.get(projectId);
  if (!doc || doc.type !== "user" || !isOwnedBy(doc, userId)) {
    return null;
  }
  return doc;
}

/** Preferences row for the signed-in user, or null if none saved yet. */
export async function getOwnedUserPreferences(
  ctx: DbCtx,
  userId: Id<"users">,
): Promise<Doc<"userPreferences"> | null> {
  return (
    (await ctx.db
      .query("userPreferences")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique()) ?? null
  );
}

/** User-owned label only (not system). Used before rename/delete. */
export async function getOwnedUserLabel(
  ctx: DbCtx,
  labelId: Id<"labels">,
  userId: Id<"users">,
): Promise<Doc<"labels"> | null> {
  const doc = await ctx.db.get(labelId);
  if (!doc || doc.type !== "user" || !isOwnedBy(doc, userId)) {
    return null;
  }
  return doc;
}
