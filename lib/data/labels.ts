import { and, eq } from "drizzle-orm";

import type { AppDb } from "@/db/client";
import { labels, subTodos, todos } from "@/db/schema";
import { isProtectedLabelName } from "@/convex/lib/labels";
import { createId } from "@/lib/ids";

import type { AccessContext } from "./access";
import { workspaceSubTodoFilter, workspaceTodoFilter } from "./access";
import {
  getAccessibleLabel,
  getWritableLabel,
  listAccessibleLabels,
} from "./ownership";
import { serializeLabel } from "./serialize";
import type { LabelDto } from "./types";
import { DEFAULT_LABEL_NAME, findSystemLabel } from "./system";

export async function listLabels(
  db: AppDb,
  access: AccessContext,
): Promise<LabelDto[]> {
  const rows = await listAccessibleLabels(db, access);
  return rows.map(serializeLabel);
}

export async function getLabelById(
  db: AppDb,
  access: AccessContext,
  labelId: string,
): Promise<LabelDto | null> {
  const row = await getAccessibleLabel(db, labelId, access);
  return row ? serializeLabel(row) : null;
}

export async function getDefaultLabel(db: AppDb): Promise<LabelDto | null> {
  const row = await findSystemLabel(db, DEFAULT_LABEL_NAME);
  return row ? serializeLabel(row) : null;
}

export async function createLabel(
  db: AppDb,
  access: AccessContext,
  name: string,
): Promise<string> {
  const id = createId("lbl");
  await db.insert(labels).values({
    id,
    userId: access.userId,
    orgId: access.orgId,
    createdBy: access.userId,
    name,
    type: "user",
  });
  return id;
}

export async function renameLabel(
  db: AppDb,
  access: AccessContext,
  labelId: string,
  name: string,
): Promise<string | null> {
  const label = await getWritableLabel(db, labelId, access);
  if (!label) return null;
  const trimmed = name.trim();
  if (!trimmed) return null;
  await db
    .update(labels)
    .set({ name: trimmed, updatedAt: new Date() })
    .where(eq(labels.id, labelId));
  return labelId;
}

/**
 * Deletes a user label after moving its todos/sub-todos to the default
 * system label. Protected / system labels are rejected.
 */
export async function deleteLabel(
  db: AppDb,
  access: AccessContext,
  labelId: string,
): Promise<string | null> {
  const label = await getWritableLabel(db, labelId, access);
  if (!label || isProtectedLabelName(label.name)) return null;

  const defaultLabel = await findSystemLabel(db, DEFAULT_LABEL_NAME);
  if (!defaultLabel || defaultLabel.id === labelId) return null;

  await db
    .update(todos)
    .set({ labelId: defaultLabel.id, updatedAt: new Date() })
    .where(and(workspaceTodoFilter(access), eq(todos.labelId, labelId)));
  await db
    .update(subTodos)
    .set({ labelId: defaultLabel.id, updatedAt: new Date() })
    .where(and(workspaceSubTodoFilter(access), eq(subTodos.labelId, labelId)));
  await db.delete(labels).where(eq(labels.id, labelId));
  return labelId;
}
