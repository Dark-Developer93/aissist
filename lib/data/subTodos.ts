import { and, eq, sql } from "drizzle-orm";

import type { AppDb } from "@/db/client";
import { subTodos } from "@/db/schema";
import { createId } from "@/lib/ids";

import {
  getOwnedSubTodo,
  getOwnedTodo,
  getReadableLabel,
  getReadableProject,
} from "./ownership";
import { serializeSubTodo } from "./serialize";
import type {
  CreateSubTodoInput,
  SubTodoDto,
  UpdateSubTodoInput,
} from "./types";

export async function listSubTodos(
  db: AppDb,
  userId: string,
): Promise<SubTodoDto[]> {
  const rows = await db
    .select()
    .from(subTodos)
    .where(eq(subTodos.userId, userId));
  return rows.map(serializeSubTodo);
}

export async function listSubTodosByParentId(
  db: AppDb,
  userId: string,
  parentId: string,
): Promise<SubTodoDto[]> {
  const rows = await db
    .select()
    .from(subTodos)
    .where(and(eq(subTodos.userId, userId), eq(subTodos.parentId, parentId)));
  return rows.map(serializeSubTodo);
}

export async function listIncompleteSubTodos(
  db: AppDb,
  userId: string,
  parentId: string,
): Promise<SubTodoDto[]> {
  const rows = await db
    .select()
    .from(subTodos)
    .where(
      and(
        eq(subTodos.userId, userId),
        eq(subTodos.parentId, parentId),
        eq(subTodos.isCompleted, false),
      ),
    );
  return rows.map(serializeSubTodo);
}

export async function listCompletedSubTodos(
  db: AppDb,
  userId: string,
  parentId: string,
): Promise<SubTodoDto[]> {
  const rows = await db
    .select()
    .from(subTodos)
    .where(
      and(
        eq(subTodos.userId, userId),
        eq(subTodos.parentId, parentId),
        eq(subTodos.isCompleted, true),
      ),
    );
  return rows.map(serializeSubTodo);
}

export async function createSubTodo(
  db: AppDb,
  userId: string,
  input: CreateSubTodoInput,
): Promise<string | null> {
  const [parent, project, label] = await Promise.all([
    getOwnedTodo(db, input.parentId, userId),
    getReadableProject(db, input.projectId, userId),
    getReadableLabel(db, input.labelId, userId),
  ]);
  if (!parent || !project || !label) return null;

  const id = createId("sub");
  await db.insert(subTodos).values({
    id,
    userId,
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
  userId: string,
  input: UpdateSubTodoInput,
): Promise<{ id: string; renamed: boolean } | null> {
  const [existing, parent, project, label] = await Promise.all([
    getOwnedSubTodo(db, input.taskId, userId),
    getOwnedTodo(db, input.parentId, userId),
    getReadableProject(db, input.projectId, userId),
    getReadableLabel(db, input.labelId, userId),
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
  userId: string,
  taskId: string,
  isCompleted: boolean,
): Promise<string | null> {
  const existing = await getOwnedSubTodo(db, taskId, userId);
  if (!existing) return null;
  await db
    .update(subTodos)
    .set({ isCompleted, updatedAt: new Date() })
    .where(eq(subTodos.id, taskId));
  return taskId;
}

export async function deleteSubTodo(
  db: AppDb,
  userId: string,
  taskId: string,
): Promise<string | null> {
  const existing = await getOwnedSubTodo(db, taskId, userId);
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
