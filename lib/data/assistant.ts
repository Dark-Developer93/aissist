import type { AppDb } from "@/db/client";
import type { ApplyResult, Proposal } from "@/convex/lib/assistant/proposal";
import {
  DESCRIPTION_MAX_LENGTH,
  TITLE_MAX_LENGTH,
} from "@/convex/lib/assistant/proposal";
import { isSaneDueDate } from "@/convex/lib/dates";

import type { AccessContext } from "./access";
import {
  getAccessibleLabel,
  getAccessibleProject,
  getAccessibleSubTodo,
  getAccessibleTodo,
} from "./ownership";
import {
  createSubTodo,
  deleteSubTodo,
  setSubTodoCompleted,
  updateSubTodo,
} from "./subTodos";
import {
  DEFAULT_LABEL_NAME,
  DEFAULT_PROJECT_NAME,
  findSystemLabel,
  findSystemProject,
} from "./system";
import { createTodo, deleteTodo, setTodoCompleted, updateTodo } from "./todos";

const MAX_CAPTURED_TASKS = 20;

function validateFields(fields: {
  title?: string;
  description?: string;
  dueDate?: number;
  priority?: number;
}): string | null {
  if (fields.title !== undefined) {
    const title = fields.title.trim();
    if (!title) return "The task title can't be empty.";
    if (title.length > TITLE_MAX_LENGTH) {
      return `The task title must be at most ${TITLE_MAX_LENGTH} characters.`;
    }
  }
  if (
    fields.description !== undefined &&
    fields.description.length > DESCRIPTION_MAX_LENGTH
  ) {
    return `The description must be at most ${DESCRIPTION_MAX_LENGTH} characters.`;
  }
  if (fields.dueDate !== undefined && !isSaneDueDate(fields.dueDate)) {
    return "The due date is not a valid date.";
  }
  if (
    fields.priority !== undefined &&
    (![1, 2, 3, 4].includes(fields.priority) ||
      !Number.isInteger(fields.priority))
  ) {
    return "Priority must be 1–4.";
  }
  return null;
}

async function defaults(db: AppDb) {
  const [project, label] = await Promise.all([
    findSystemProject(db, DEFAULT_PROJECT_NAME),
    findSystemLabel(db, DEFAULT_LABEL_NAME),
  ]);
  if (!project || !label) {
    throw new Error("The default project or label is missing");
  }
  return { project, label };
}

/** Apply a confirmed assistant proposal against Neon. */
export async function applyProposal(
  db: AppDb,
  access: AccessContext,
  proposal: Proposal,
): Promise<ApplyResult> {
  switch (proposal.action) {
    case "create_task": {
      const invalid = validateFields(proposal);
      if (invalid) return { ok: false, error: invalid };
      const fallback = await defaults(db);
      const projectId = proposal.projectId ?? fallback.project.id;
      const labelId = proposal.labelId ?? fallback.label.id;
      const [project, label] = await Promise.all([
        getAccessibleProject(db, projectId, access),
        getAccessibleLabel(db, labelId, access),
      ]);
      if (!project || !label) {
        return { ok: false, error: "Unknown project or label." };
      }
      const id = await createTodo(db, access, {
        taskName: proposal.title.trim(),
        description: proposal.description,
        dueDate: proposal.dueDate,
        priority: proposal.priority,
        projectId,
        labelId,
      });
      if (!id) return { ok: false, error: "Couldn't create the task." };
      return { ok: true, message: "Task created." };
    }
    case "create_subtask": {
      const invalid = validateFields(proposal);
      if (invalid) return { ok: false, error: invalid };
      const parent = await getAccessibleTodo(db, proposal.parentTaskId, access);
      if (!parent) return { ok: false, error: "Parent task not found." };
      const id = await createSubTodo(db, access, {
        parentId: parent.id,
        taskName: proposal.title.trim(),
        description: proposal.description,
        dueDate: proposal.dueDate,
        priority: proposal.priority,
        projectId: parent.projectId,
        labelId: parent.labelId,
      });
      if (!id) return { ok: false, error: "Couldn't create the sub-task." };
      return { ok: true, message: "Sub-task added." };
    }
    case "update_task": {
      const invalid = validateFields(proposal.changes);
      if (invalid) return { ok: false, error: invalid };
      if (proposal.target === "task") {
        const existing = await getAccessibleTodo(db, proposal.taskId, access);
        if (!existing) return { ok: false, error: "Task not found." };
        const projectId = proposal.changes.projectId ?? existing.projectId;
        const labelId = proposal.changes.labelId ?? existing.labelId;
        const updated = await updateTodo(db, access, {
          taskId: existing.id,
          taskName: proposal.changes.title?.trim() ?? existing.taskName,
          description:
            proposal.changes.description ?? existing.description ?? undefined,
          dueDate: proposal.changes.dueDate ?? existing.dueDate.getTime(),
          priority: proposal.changes.priority ?? existing.priority,
          projectId,
          labelId,
        });
        if (!updated) return { ok: false, error: "Couldn't update the task." };
        return { ok: true, message: "Changes saved." };
      }
      const existing = await getAccessibleSubTodo(db, proposal.taskId, access);
      if (!existing) return { ok: false, error: "Sub-task not found." };
      const updated = await updateSubTodo(db, access, {
        taskId: existing.id,
        parentId: existing.parentId,
        taskName: proposal.changes.title?.trim() ?? existing.taskName,
        description:
          proposal.changes.description ?? existing.description ?? undefined,
        dueDate: proposal.changes.dueDate ?? existing.dueDate.getTime(),
        priority: proposal.changes.priority ?? existing.priority,
        projectId: existing.projectId,
        labelId: existing.labelId,
      });
      if (!updated)
        return { ok: false, error: "Couldn't update the sub-task." };
      return { ok: true, message: "Changes saved." };
    }
    case "set_completed": {
      if (proposal.target === "task") {
        const id = await setTodoCompleted(
          db,
          access,
          proposal.taskId,
          proposal.completed,
        );
        if (!id) return { ok: false, error: "Task not found." };
      } else {
        const id = await setSubTodoCompleted(
          db,
          access,
          proposal.taskId,
          proposal.completed,
        );
        if (!id) return { ok: false, error: "Sub-task not found." };
      }
      return {
        ok: true,
        message: proposal.completed ? "Marked as done." : "Reopened.",
      };
    }
    case "delete_task": {
      if (proposal.target === "task") {
        const id = await deleteTodo(db, access, proposal.taskId);
        if (!id) return { ok: false, error: "Task not found." };
      } else {
        const id = await deleteSubTodo(db, access, proposal.taskId);
        if (!id) return { ok: false, error: "Sub-task not found." };
      }
      return { ok: true, message: "Deleted." };
    }
    default: {
      const exhaustive: never = proposal;
      return {
        ok: false,
        error: `Unknown action ${JSON.stringify(exhaustive)}`,
      };
    }
  }
}

export async function createCapturedTasks(
  db: AppDb,
  access: AccessContext,
  tasks: Array<{
    title: string;
    description?: string;
    dueDate: number;
    priority: number;
    projectId?: string;
  }>,
): Promise<{ ok: true; created: number } | { ok: false; error: string }> {
  if (tasks.length === 0 || tasks.length > MAX_CAPTURED_TASKS) {
    return {
      ok: false,
      error: `Pick between 1 and ${MAX_CAPTURED_TASKS} tasks.`,
    };
  }
  const fallback = await defaults(db);
  const results = await Promise.all(
    tasks.map(async (task) => {
      const invalid = validateFields(task);
      if (invalid) return { ok: false as const, error: invalid };
      const projectId = task.projectId ?? fallback.project.id;
      const project = await getAccessibleProject(db, projectId, access);
      if (!project) {
        return { ok: false as const, error: "Unknown project." };
      }
      const id = await createTodo(db, access, {
        taskName: task.title.trim(),
        description: task.description,
        dueDate: task.dueDate,
        priority: task.priority,
        projectId,
        labelId: fallback.label.id,
      });
      if (!id) {
        return {
          ok: false as const,
          error: "Couldn't create a captured task.",
        };
      }
      return { ok: true as const };
    }),
  );
  const failure = results.find((result) => !result.ok);
  if (failure && !failure.ok) {
    return { ok: false, error: failure.error };
  }
  return { ok: true, created: results.length };
}
