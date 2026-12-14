import type { InferSelectModel } from "drizzle-orm";

import type { labels, projects, subTodos, todos } from "@/db/schema";

import type { LabelDto, ProjectDto, SubTodoDto, TodoDto } from "./types";

type ProjectRow = InferSelectModel<typeof projects>;
type LabelRow = InferSelectModel<typeof labels>;
type TodoRow = InferSelectModel<typeof todos>;
type SubTodoRow = InferSelectModel<typeof subTodos>;

export function serializeProject(row: ProjectRow): ProjectDto {
  return {
    _id: row.id,
    _creationTime: row.createdAt.getTime(),
    userId: row.userId,
    orgId: row.orgId,
    createdBy: row.createdBy,
    name: row.name,
    type: row.type,
  };
}

export function serializeLabel(row: LabelRow): LabelDto {
  return {
    _id: row.id,
    _creationTime: row.createdAt.getTime(),
    userId: row.userId,
    orgId: row.orgId,
    createdBy: row.createdBy,
    name: row.name,
    type: row.type,
  };
}

export function serializeTodo(row: TodoRow): TodoDto {
  return {
    _id: row.id,
    _creationTime: row.createdAt.getTime(),
    userId: row.userId,
    orgId: row.orgId,
    createdBy: row.createdBy,
    assigneeId: row.assigneeId,
    projectId: row.projectId,
    labelId: row.labelId,
    taskName: row.taskName,
    description: row.description ?? undefined,
    dueDate: row.dueDate.getTime(),
    priority: row.priority,
    isCompleted: row.isCompleted,
    planOrder: row.planOrder ?? undefined,
  };
}

export function serializeSubTodo(row: SubTodoRow): SubTodoDto {
  return {
    _id: row.id,
    _creationTime: row.createdAt.getTime(),
    userId: row.userId,
    orgId: row.orgId,
    createdBy: row.createdBy,
    assigneeId: row.assigneeId,
    projectId: row.projectId,
    labelId: row.labelId,
    parentId: row.parentId,
    taskName: row.taskName,
    description: row.description ?? undefined,
    dueDate: row.dueDate.getTime(),
    priority: row.priority,
    isCompleted: row.isCompleted,
  };
}
