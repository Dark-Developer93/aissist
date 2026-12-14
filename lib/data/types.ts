/**
 * Wire shapes returned by the Neon data API. Field names mirror Convex docs
 * (`_id`, `_creationTime`, epoch `dueDate`) so dual-path UI stays compatible.
 */

export type OwnerType = "user" | "system";

export type ProjectDto = {
  _id: string;
  _creationTime: number;
  userId: string | null;
  orgId?: string | null;
  createdBy?: string | null;
  name: string;
  type: OwnerType;
};

export type LabelDto = {
  _id: string;
  _creationTime: number;
  userId: string | null;
  orgId?: string | null;
  createdBy?: string | null;
  name: string;
  type: OwnerType;
};

export type TodoDto = {
  _id: string;
  _creationTime: number;
  userId: string;
  orgId?: string | null;
  createdBy?: string | null;
  assigneeId?: string | null;
  projectId: string;
  labelId: string;
  taskName: string;
  description?: string;
  dueDate: number;
  priority: number;
  isCompleted: boolean;
  planOrder?: number;
};

export type SubTodoDto = {
  _id: string;
  _creationTime: number;
  userId: string;
  orgId?: string | null;
  createdBy?: string | null;
  assigneeId?: string | null;
  projectId: string;
  labelId: string;
  parentId: string;
  taskName: string;
  description?: string;
  dueDate: number;
  priority: number;
  isCompleted: boolean;
};

export type CreateTodoInput = {
  taskName: string;
  description?: string;
  priority: number;
  dueDate: number;
  projectId: string;
  labelId: string;
  embedding?: number[] | null;
  assigneeId?: string | null;
};

export type UpdateTodoInput = {
  taskId: string;
  taskName: string;
  description?: string;
  priority: number;
  dueDate: number;
  projectId: string;
  labelId: string;
  assigneeId?: string | null;
};

export type CreateSubTodoInput = CreateTodoInput & {
  parentId: string;
};

export type UpdateSubTodoInput = UpdateTodoInput & {
  parentId: string;
};
