import { and, eq, or, isNull } from "drizzle-orm";

import type { AppDb } from "@/db/client";
import {
  labels,
  projects,
  subTodos,
  todos,
  userPreferences,
} from "@/db/schema";

import {
  type AccessContext,
  canReadScopedRow,
  canWriteScopedRow,
  workspaceLabelFilter,
  workspaceProjectFilter,
  workspaceSubTodoFilter,
  workspaceTodoFilter,
} from "./access";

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

/** Personal-only helper kept for call sites that have not moved to AccessContext. */
export async function getOwnedTodo(db: AppDb, taskId: string, userId: string) {
  const rows = await db
    .select()
    .from(todos)
    .where(
      and(eq(todos.id, taskId), eq(todos.userId, userId), isNull(todos.orgId)),
    )
    .limit(1);
  return rows[0] ?? null;
}

export async function getAccessibleTodo(
  db: AppDb,
  taskId: string,
  access: AccessContext,
) {
  const rows = await db
    .select()
    .from(todos)
    .where(and(eq(todos.id, taskId), workspaceTodoFilter(access)))
    .limit(1);
  const row = rows[0] ?? null;
  return canReadScopedRow(row, access) ? row : null;
}

export async function getOwnedSubTodo(
  db: AppDb,
  taskId: string,
  userId: string,
) {
  const rows = await db
    .select()
    .from(subTodos)
    .where(
      and(
        eq(subTodos.id, taskId),
        eq(subTodos.userId, userId),
        isNull(subTodos.orgId),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}

export async function getAccessibleSubTodo(
  db: AppDb,
  taskId: string,
  access: AccessContext,
) {
  const rows = await db
    .select()
    .from(subTodos)
    .where(and(eq(subTodos.id, taskId), workspaceSubTodoFilter(access)))
    .limit(1);
  const row = rows[0] ?? null;
  return canReadScopedRow(row, access) ? row : null;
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
          and(
            eq(projects.type, "user"),
            eq(projects.userId, userId),
            isNull(projects.orgId),
          ),
        ),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}

export async function getAccessibleProject(
  db: AppDb,
  projectId: string,
  access: AccessContext,
) {
  const rows = await db
    .select()
    .from(projects)
    .where(and(eq(projects.id, projectId), workspaceProjectFilter(access)))
    .limit(1);
  const row = rows[0] ?? null;
  return canReadScopedRow(row, access) || row?.type === "system" ? row : null;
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
          and(
            eq(labels.type, "user"),
            eq(labels.userId, userId),
            isNull(labels.orgId),
          ),
        ),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}

export async function getAccessibleLabel(
  db: AppDb,
  labelId: string,
  access: AccessContext,
) {
  const rows = await db
    .select()
    .from(labels)
    .where(and(eq(labels.id, labelId), workspaceLabelFilter(access)))
    .limit(1);
  const row = rows[0] ?? null;
  return canReadScopedRow(row, access) || row?.type === "system" ? row : null;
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
        isNull(projects.orgId),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}

export async function getWritableProject(
  db: AppDb,
  projectId: string,
  access: AccessContext,
) {
  const rows = await db
    .select()
    .from(projects)
    .where(
      and(
        eq(projects.id, projectId),
        eq(projects.type, "user"),
        access.orgId
          ? eq(projects.orgId, access.orgId)
          : and(isNull(projects.orgId), eq(projects.userId, access.userId)),
      ),
    )
    .limit(1);
  const row = rows[0] ?? null;
  return canWriteScopedRow(row, access) ? row : null;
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
        isNull(labels.orgId),
      ),
    )
    .limit(1);
  return rows[0] ?? null;
}

export async function getWritableLabel(
  db: AppDb,
  labelId: string,
  access: AccessContext,
) {
  const rows = await db
    .select()
    .from(labels)
    .where(
      and(
        eq(labels.id, labelId),
        eq(labels.type, "user"),
        access.orgId
          ? eq(labels.orgId, access.orgId)
          : and(isNull(labels.orgId), eq(labels.userId, access.userId)),
      ),
    )
    .limit(1);
  const row = rows[0] ?? null;
  return canWriteScopedRow(row, access) ? row : null;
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
        and(
          eq(projects.type, "user"),
          eq(projects.userId, userId),
          isNull(projects.orgId),
        ),
        and(isNull(projects.userId), eq(projects.type, "system")),
      ),
    );
}

export async function listAccessibleProjects(db: AppDb, access: AccessContext) {
  return db.select().from(projects).where(workspaceProjectFilter(access));
}

export async function listReadableLabels(db: AppDb, userId: string) {
  return db
    .select()
    .from(labels)
    .where(
      or(
        eq(labels.type, "system"),
        and(
          eq(labels.type, "user"),
          eq(labels.userId, userId),
          isNull(labels.orgId),
        ),
        and(isNull(labels.userId), eq(labels.type, "system")),
      ),
    );
}

export async function listAccessibleLabels(db: AppDb, access: AccessContext) {
  return db.select().from(labels).where(workspaceLabelFilter(access));
}
