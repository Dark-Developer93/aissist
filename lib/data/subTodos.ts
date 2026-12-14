import { and, eq, sql } from "drizzle-orm";

import type { AppDb } from "@/db/client";
import { subTodos } from "@/db/schema";
import { createId } from "@/lib/ids";

import type { AccessContext } from "./access";
import { workspaceSubTodoFilter } from "./access";
import {
  getAccessibleLabel,
  getAccessibleProject,
  getAccessibleSubTodo,
  getAccessibleTodo,
} from "./ownership";
import { serializeSubTodo } from "./serialize";
import type {
  CreateSubTodoInput,
  SubTodoDto,
  UpdateSubTodoInput,
} from "./types";

export async function listSubTodos(
  db: AppDb,
  access: AccessContext,
): Promise<SubTodoDto[]> {
  const rows = await db
    .select()
    .from(subTodos)
    .where(workspaceSubTodoFilter(access));
  return rows.map(serializeSubTodo);
}

export async function listSubTodosByParentId(
  db: AppDb,
  access: AccessContext,
  parentId: string,
): Promise<SubTodoDto[]> {
  const rows = await db
    .select()
    .from(subTodos)
    .where(
      and(workspaceSubTodoFilter(access), eq(subTodos.parentId, parentId)),
    );
  return rows.map(serializeSubTodo);
}

export async function listIncompleteSubTodos(
  db: AppDb,
  access: AccessContext,
  parentId: string,
): Promise<SubTodoDto[]> {
  const rows = await db
    .select()
    .from(subTodos)
    .where(
      and(
        workspaceSubTodoFilter(access),
        eq(subTodos.parentId, parentId),
        eq(subTodos.isCompleted, false),
      ),
    );
  return rows.map(serializeSubTodo);
}

export async function listCompletedSubTodos(
  db: AppDb,
  access: AccessContext,
  parentId: string,
): Promise<SubTodoDto[]> {
  const rows = await db
    .select()
    .from(subTodos)
    .where(
      and(
        workspaceSubTodoFilter(access),
        eq(subTodos.parentId, parentId),
        eq(subTodos.isCompleted, true),
      ),
    );
  return rows.map(serializeSubTodo);
}

export async function createSubTodo(
  db: AppDb,
  access: AccessContext,
  input: CreateSubTodoInput,
): Promise<string | null> {
  const [parent, project, label] = await Promise.all([
    getAccessibleTodo(db, input.parentId, access),
    getAccessibleProject(db, input.projectId, access),
    getAccessibleLabel(db, input.labelId, access),
  ]);
  if (!parent || !project || !label) return null;

  const id = createId("sub");
  await db.insert(subTodos).values({
    id,
    userId: access.userId,
    orgId: access.orgId,
    createdBy: access.userId,
    assigneeId: access.orgId ? input.assigneeId ?? null : null,
    parentId: input.parentId,
    projectId: input.projectId,
    labelId: input.labelId,
    taskName: input.taskName,
    description: input.description,
    dueDate: new Date(input.dueDate),
    priority: input.priority,
    isCompleted: false,
    embedding: input.embedding ?? null,
  });
  return id;
}

export async function updateSubTodo(
  db: AppDb,
  access: AccessContext,
  input: UpdateSubTodoInput,
): Promise<{ id: string; renamed: boolean } | null> {
  const [existing, parent, project, label] = await Promise.all([
    getAccessibleSubTodo(db, input.taskId, access),
    getAccessibleTodo(db, input.parentId, access),
    getAccessibleProject(db, input.projectId, access),
    getAccessibleLabel(db, input.labelId, access),
  ]);
  if (!existing || !parent || !project || !label) return null;

  const renamed = existing.taskName !== input.taskName;
  await db
    .update(subTodos)
    .set({
      taskName: input.taskName,
      description: input.description,
      priority: input.priority,
      dueDate: new Date(input.dueDate),
      projectId: input.projectId,
      labelId: input.labelId,
      parentId: input.parentId,
      updatedAt: new Date(),
      ...(renamed ? { embedding: null } : {}),
    })
    .where(eq(subTodos.id, input.taskId));
  return { id: input.taskId, renamed };
}

export async function setSubTodoCompleted(
  db: AppDb,
  access: AccessContext,
  taskId: string,
  isCompleted: boolean,
): Promise<string | null> {
  const existing = await getAccessibleSubTodo(db, taskId, access);
  if (!existing) return null;
  await db
    .update(subTodos)
    .set({ isCompleted, updatedAt: new Date() })
    .where(eq(subTodos.id, taskId));
  return taskId;
}

export async function deleteSubTodo(
  db: AppDb,
  access: AccessContext,
  taskId: string,
): Promise<string | null> {
  const existing = await getAccessibleSubTodo(db, taskId, access);
  if (!existing) return null;
  await db.delete(subTodos).where(eq(subTodos.id, taskId));
  return taskId;
}

export async function updateSubTodoEmbedding(
  db: AppDb,
  taskId: string,
  embedding: number[],
): Promise<void> {
  await db
    .update(subTodos)
    .set({ embedding, updatedAt: new Date() })
    .where(eq(subTodos.id, taskId));
}

export async function listSubTodosMissingEmbeddings(db: AppDb, limit = 25) {
  return db
    .select({
      id: subTodos.id,
      userId: subTodos.userId,
      taskName: subTodos.taskName,
    })
    .from(subTodos)
    .where(sql`${subTodos.embedding} is null`)
    .limit(limit);
}
