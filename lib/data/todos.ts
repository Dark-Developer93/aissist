import { and, eq, inArray, lt, lte, gte, sql } from "drizzle-orm";

import type { AppDb } from "@/db/client";
import { todos } from "@/db/schema";
import { createId } from "@/lib/ids";
import { sortByPlanOrder } from "@/convex/lib/smart/planOrder";
import { groupUpcomingTodos, resolveTodayBounds } from "@/convex/lib/dates";
import { hasNoDueDate, isHighPriority } from "@/convex/lib/todoFilters";

import type { AccessContext } from "./access";
import { workspaceTodoFilter } from "./access";
import { deleteOwnedSubTodosForParent } from "./lifecycle";
import {
  getAccessibleLabel,
  getAccessibleProject,
  getAccessibleTodo,
} from "./ownership";
import { serializeTodo } from "./serialize";
import type { CreateTodoInput, TodoDto, UpdateTodoInput } from "./types";

export async function listTodos(
  db: AppDb,
  access: AccessContext,
): Promise<TodoDto[]> {
  const rows = await db.select().from(todos).where(workspaceTodoFilter(access));
  return rows.map(serializeTodo);
}

export async function listCompletedTodos(
  db: AppDb,
  access: AccessContext,
): Promise<TodoDto[]> {
  const rows = await db
    .select()
    .from(todos)
    .where(and(workspaceTodoFilter(access), eq(todos.isCompleted, true)));
  return rows.map(serializeTodo);
}

export async function listIncompleteTodos(
  db: AppDb,
  access: AccessContext,
): Promise<TodoDto[]> {
  const rows = await db
    .select()
    .from(todos)
    .where(and(workspaceTodoFilter(access), eq(todos.isCompleted, false)));
  return rows.map(serializeTodo);
}

export async function countTodos(
  db: AppDb,
  access: AccessContext,
): Promise<number> {
  const rows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(todos)
    .where(workspaceTodoFilter(access));
  return rows[0]?.count ?? 0;
}

export async function listTodosByProjectId(
  db: AppDb,
  access: AccessContext,
  projectId: string,
): Promise<TodoDto[]> {
  const rows = await db
    .select()
    .from(todos)
    .where(and(workspaceTodoFilter(access), eq(todos.projectId, projectId)));
  return rows.map(serializeTodo);
}

export async function listCompletedTodosByProjectId(
  db: AppDb,
  access: AccessContext,
  projectId: string,
): Promise<TodoDto[]> {
  const rows = await db
    .select()
    .from(todos)
    .where(
      and(
        workspaceTodoFilter(access),
        eq(todos.projectId, projectId),
        eq(todos.isCompleted, true),
      ),
    );
  return rows.map(serializeTodo);
}

export async function listIncompleteTodosByProjectId(
  db: AppDb,
  access: AccessContext,
  projectId: string,
): Promise<TodoDto[]> {
  const rows = await db
    .select()
    .from(todos)
    .where(
      and(
        workspaceTodoFilter(access),
        eq(todos.projectId, projectId),
        eq(todos.isCompleted, false),
      ),
    );
  return rows.map(serializeTodo);
}

export async function listIncompleteTodosByLabelId(
  db: AppDb,
  access: AccessContext,
  labelId: string,
): Promise<TodoDto[]> {
  const label = await getAccessibleLabel(db, labelId, access);
  if (!label) return [];
  const rows = await db
    .select()
    .from(todos)
    .where(
      and(
        workspaceTodoFilter(access),
        eq(todos.labelId, labelId),
        eq(todos.isCompleted, false),
      ),
    );
  return rows.map(serializeTodo);
}

export async function listCompletedTodosByLabelId(
  db: AppDb,
  access: AccessContext,
  labelId: string,
): Promise<TodoDto[]> {
  const label = await getAccessibleLabel(db, labelId, access);
  if (!label) return [];
  const rows = await db
    .select()
    .from(todos)
    .where(
      and(
        workspaceTodoFilter(access),
        eq(todos.labelId, labelId),
        eq(todos.isCompleted, true),
      ),
    );
  return rows.map(serializeTodo);
}

/** Open-task counts keyed by label id for the Filters & Labels list. */
export async function getOpenTodoCountsByLabel(
  db: AppDb,
  access: AccessContext,
): Promise<Record<string, number>> {
  const rows = await db
    .select({
      labelId: todos.labelId,
      count: sql<number>`count(*)::int`,
    })
    .from(todos)
    .where(and(workspaceTodoFilter(access), eq(todos.isCompleted, false)))
    .groupBy(todos.labelId);

  return Object.fromEntries(rows.map((row) => [row.labelId, row.count]));
}

export async function listHighPriorityTodos(
  db: AppDb,
  access: AccessContext,
): Promise<TodoDto[]> {
  const rows = await listIncompleteTodos(db, access);
  return rows.filter((todo) => isHighPriority(todo.priority));
}

export async function listNoDueDateTodos(
  db: AppDb,
  access: AccessContext,
): Promise<TodoDto[]> {
  const rows = await listIncompleteTodos(db, access);
  return rows.filter((todo) => hasNoDueDate(todo.dueDate));
}

export async function listAssignedToMeTodos(
  db: AppDb,
  access: AccessContext,
): Promise<TodoDto[]> {
  if (!access.orgId) return [];
  const rows = await db
    .select()
    .from(todos)
    .where(
      and(
        workspaceTodoFilter(access),
        eq(todos.assigneeId, access.userId),
        eq(todos.isCompleted, false),
      ),
    );
  return rows.map(serializeTodo);
}

export async function getTodosByIds(
  db: AppDb,
  access: AccessContext,
  ids: string[],
): Promise<TodoDto[]> {
  if (ids.length === 0) return [];
  const rows = await db
    .select()
    .from(todos)
    .where(and(workspaceTodoFilter(access), inArray(todos.id, ids)));
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids
    .map((id) => byId.get(id))
    .filter((r): r is NonNullable<typeof r> => Boolean(r))
    .map(serializeTodo);
}

export async function listTodayTodos(
  db: AppDb,
  access: AccessContext,
  tzOffsetMinutes?: number,
): Promise<TodoDto[]> {
  const now = Date.now();
  const { start, end, inclusiveEnd } = resolveTodayBounds(now, tzOffsetMinutes);
  const startDate = new Date(start);
  const endDate = new Date(end);
  const rows = await db
    .select()
    .from(todos)
    .where(
      and(
        workspaceTodoFilter(access),
        eq(todos.isCompleted, false),
        gte(todos.dueDate, startDate),
        inclusiveEnd ? lte(todos.dueDate, endDate) : lt(todos.dueDate, endDate),
      ),
    );
  return sortByPlanOrder(rows.map(serializeTodo));
}

export async function listOverdueTodos(
  db: AppDb,
  access: AccessContext,
  tzOffsetMinutes?: number,
): Promise<TodoDto[]> {
  const now = Date.now();
  const { start } = resolveTodayBounds(now, tzOffsetMinutes);
  const rows = await db
    .select()
    .from(todos)
    .where(
      and(
        workspaceTodoFilter(access),
        eq(todos.isCompleted, false),
        lt(todos.dueDate, new Date(start)),
      ),
    );
  return rows.map(serializeTodo);
}

export async function groupTodosByDate(
  db: AppDb,
  access: AccessContext,
  tzOffsetMinutes?: number,
): Promise<Record<string, TodoDto[]>> {
  const all = await listTodos(db, access);
  return groupUpcomingTodos(all, Date.now(), tzOffsetMinutes);
}

export async function createTodo(
  db: AppDb,
  access: AccessContext,
  input: CreateTodoInput,
): Promise<string | null> {
  const [project, label] = await Promise.all([
    getAccessibleProject(db, input.projectId, access),
    getAccessibleLabel(db, input.labelId, access),
  ]);
  if (!project || !label) return null;

  if (input.assigneeId && access.orgId) {
    // Assignee must be resolvable later; membership checked at API layer.
  }

  const id = createId("todo");
  await db.insert(todos).values({
    id,
    userId: access.userId,
    orgId: access.orgId,
    createdBy: access.userId,
    assigneeId: access.orgId ? input.assigneeId ?? null : null,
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

export async function updateTodo(
  db: AppDb,
  access: AccessContext,
  input: UpdateTodoInput,
): Promise<{ id: string; renamed: boolean } | null> {
  const existing = await getAccessibleTodo(db, input.taskId, access);
  if (!existing) return null;
  const [project, label] = await Promise.all([
    getAccessibleProject(db, input.projectId, access),
    getAccessibleLabel(db, input.labelId, access),
  ]);
  if (!project || !label) return null;

  const renamed = existing.taskName !== input.taskName;
  await db
    .update(todos)
    .set({
      taskName: input.taskName,
      description: input.description,
      priority: input.priority,
      dueDate: new Date(input.dueDate),
      projectId: input.projectId,
      labelId: input.labelId,
      ...(access.orgId && input.assigneeId !== undefined
        ? { assigneeId: input.assigneeId }
        : {}),
      updatedAt: new Date(),
      ...(renamed ? { embedding: null } : {}),
    })
    .where(eq(todos.id, input.taskId));
  return { id: input.taskId, renamed };
}

export async function setTodoAssignee(
  db: AppDb,
  access: AccessContext,
  taskId: string,
  assigneeId: string | null,
): Promise<string | null> {
  if (!access.orgId) return null;
  const existing = await getAccessibleTodo(db, taskId, access);
  if (!existing) return null;
  await db
    .update(todos)
    .set({ assigneeId, updatedAt: new Date() })
    .where(eq(todos.id, taskId));
  return taskId;
}

export async function setTodoCompleted(
  db: AppDb,
  access: AccessContext,
  taskId: string,
  isCompleted: boolean,
): Promise<string | null> {
  const existing = await getAccessibleTodo(db, taskId, access);
  if (!existing) return null;
  await db
    .update(todos)
    .set({ isCompleted, updatedAt: new Date() })
    .where(eq(todos.id, taskId));
  return taskId;
}

export async function deleteTodo(
  db: AppDb,
  access: AccessContext,
  taskId: string,
): Promise<string | null> {
  const existing = await getAccessibleTodo(db, taskId, access);
  if (!existing) return null;
  await deleteOwnedSubTodosForParent(db, taskId, access);
  await db.delete(todos).where(eq(todos.id, taskId));
  return taskId;
}

export async function updateTodoEmbedding(
  db: AppDb,
  taskId: string,
  embedding: number[],
): Promise<void> {
  await db
    .update(todos)
    .set({ embedding, updatedAt: new Date() })
    .where(eq(todos.id, taskId));
}

export async function listTodosMissingEmbeddings(db: AppDb, limit = 25) {
  return db
    .select({
      id: todos.id,
      userId: todos.userId,
      taskName: todos.taskName,
    })
    .from(todos)
    .where(sql`${todos.embedding} is null`)
    .limit(limit);
}

export async function applyPlanOrder(
  db: AppDb,
  access: AccessContext,
  orderedIds: string[],
): Promise<void> {
  await Promise.all(
    orderedIds.map((id, index) =>
      db
        .update(todos)
        .set({ planOrder: index, updatedAt: new Date() })
        .where(and(eq(todos.id, id), workspaceTodoFilter(access))),
    ),
  );
}
