import { and, eq, or, isNull } from "drizzle-orm";

import type { AppDb } from "@/db/client";
import {
  labels,
  projects,
  subTodos,
  todos,
  userPreferences,
} from "@/db/schema";

export function isOwnedBy(
  doc: { userId: string | null } | null | undefined,
  userId: string,
): boolean {
  return Boolean(doc && doc.userId === userId);
}

/** Own row or shared system row. */
export function isAssignable(
  doc: { userId: string | null; type: string } | null | undefined,
  userId: string,
): boolean {
  if (!doc) return false;
  if (doc.type === "system") return true;
  return doc.userId === userId;
}

export async function getOwnedTodo(db: AppDb, taskId: string, userId: string) {
  const rows = await db
    .select()
    .from(todos)
    .where(and(eq(todos.id, taskId), eq(todos.userId, userId)))
    .limit(1);
  return rows[0] ?? null;
}

export async function getOwnedSubTodo(
  db: AppDb,
  taskId: string,
  userId: string,
) {
  const rows = await db
    .select()
    .from(subTodos)
    .where(and(eq(subTodos.id, taskId), eq(subTodos.userId, userId)))
    .limit(1);
  return rows[0] ?? null;
}

export async function getReadableProject(
  db: AppDb,
  projectId: string,
  userId: string,
) {
  const rows = await db
    .select()
    .from(projects)
    .where(
      and(
        eq(projects.id, projectId),
        or(
          eq(projects.type, "system"),
          and(eq(projects.type, "user"), eq(projects.userId, userId)),
        ),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}

export async function getReadableLabel(
  db: AppDb,
  labelId: string,
  userId: string,
) {
  const rows = await db
    .select()
    .from(labels)
    .where(
      and(
        eq(labels.id, labelId),
        or(
          eq(labels.type, "system"),
          and(eq(labels.type, "user"), eq(labels.userId, userId)),
        ),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}

export async function getOwnedUserProject(
  db: AppDb,
  projectId: string,
  userId: string,
) {
  const rows = await db
    .select()
    .from(projects)
    .where(
      and(
        eq(projects.id, projectId),
        eq(projects.type, "user"),
        eq(projects.userId, userId),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}

export async function getOwnedUserLabel(
  db: AppDb,
  labelId: string,
  userId: string,
) {
  const rows = await db
    .select()
    .from(labels)
    .where(
      and(
        eq(labels.id, labelId),
        eq(labels.type, "user"),
        eq(labels.userId, userId),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}

export async function getOwnedUserPreferences(db: AppDb, userId: string) {
  const rows = await db
    .select()
    .from(userPreferences)
    .where(eq(userPreferences.userId, userId))
    .limit(1);
  return rows[0] ?? null;
}

export async function listReadableProjects(db: AppDb, userId: string) {
  return db
    .select()
    .from(projects)
    .where(
      or(
        eq(projects.type, "system"),
        and(eq(projects.type, "user"), eq(projects.userId, userId)),
        // Defensive: treat null userId system rows even if type drifts.
        and(isNull(projects.userId), eq(projects.type, "system")),
      ),
    );
}

export async function listReadableLabels(db: AppDb, userId: string) {
  return db
    .select()
    .from(labels)
    .where(
      or(
        eq(labels.type, "system"),
        and(eq(labels.type, "user"), eq(labels.userId, userId)),
        and(isNull(labels.userId), eq(labels.type, "system")),
      ),
    );
}
