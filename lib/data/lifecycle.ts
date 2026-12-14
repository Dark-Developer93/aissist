import { and, eq } from "drizzle-orm";

import type { AppDb } from "@/db/client";
import { subTodos, todos } from "@/db/schema";
import { EMBEDDING_MODEL } from "@/convex/lib/gemini";
import { canAttemptSoftAiCall } from "@/lib/data/aiCalls";
import { trackedEmbed } from "@/lib/ai/tracking";

/**
 * Deletes owned sub-todos under a parent task. Prefer this before relying
 * solely on FK cascade so behavior matches Convex taskLifecycle.
 */
export async function deleteOwnedSubTodosForParent(
  db: AppDb,
  parentId: string,
  userId: string,
): Promise<number> {
  const rows = await db
    .select({ id: subTodos.id })
    .from(subTodos)
    .where(and(eq(subTodos.parentId, parentId), eq(subTodos.userId, userId)));
  await Promise.all(
    rows.map((row) => db.delete(subTodos).where(eq(subTodos.id, row.id))),
  );
  return rows.length;
}

/** Clears owned sub-todos that still point at a project (orphans). */
export async function deleteOwnedSubTodosForProject(
  db: AppDb,
  projectId: string,
  userId: string,
): Promise<number> {
  const rows = await db
    .select({ id: subTodos.id })
    .from(subTodos)
    .where(and(eq(subTodos.projectId, projectId), eq(subTodos.userId, userId)));
  await Promise.all(
    rows.map((row) => db.delete(subTodos).where(eq(subTodos.id, row.id))),
  );
  return rows.length;
}

/**
 * Soft-refresh embedding after a title rename. Soft-skips Gemini when the
 * shared per-minute budget or the monthly credit quota is exhausted; cron
 * backfills null embeddings.
 */
export async function refreshTitleEmbedding(
  db: AppDb,
  userId: string,
  target: "task" | "subtask",
  id: string,
  title: string,
): Promise<"embedded" | "skipped" | "failed"> {
  const canEmbed = await canAttemptSoftAiCall(db, userId, {
    model: EMBEDDING_MODEL,
  });
  if (!canEmbed) return "skipped";
  try {
    const values = await trackedEmbed(
      db,
      { userId, feature: "embedding" },
      title,
    );
    if (target === "task") {
      await db
        .update(todos)
        .set({ embedding: values, updatedAt: new Date() })
        .where(eq(todos.id, id));
    } else {
      await db
        .update(subTodos)
        .set({ embedding: values, updatedAt: new Date() })
        .where(eq(subTodos.id, id));
    }
    return "embedded";
  } catch (error) {
    console.error("Title embedding refresh failed", id, error);
    return "failed";
  }
}
