import type { Doc, Id } from "../../_generated/dataModel";
import type { DatabaseReader } from "../../_generated/server";
import { formatDueDate, isSaneDueDate } from "../dates";
import {
  DESCRIPTION_MAX_LENGTH,
  TITLE_MAX_LENGTH,
  type Proposal,
  type ProposalCard,
  type ProposalDetail,
  type TaskTarget,
} from "./proposal";

/** The two database methods the checks need (easy to fake in tests). */
export type OwnershipDb = Pick<DatabaseReader, "get" | "normalizeId">;

type UserId = Id<"users">;

export type OwnedTask =
  | { target: "task"; doc: Doc<"todos"> }
  | { target: "subtask"; doc: Doc<"subTodos"> };

export type Check<T> = { ok: true; value: T } | { ok: false; error: string };

const fail = (error: string): { ok: false; error: string } => ({
  ok: false,
  error,
});

/** True only for documents that belong to `userId`. */
export function isOwnedBy(
  doc: { userId: UserId | null } | null,
  userId: UserId,
): boolean {
  return doc !== null && doc.userId !== null && doc.userId === userId;
}

/** Projects and labels can be used when they are the user's or shared system rows. */
export function isAssignable(
  doc: Doc<"projects"> | Doc<"labels"> | null,
  userId: UserId,
): boolean {
  return doc !== null && (doc.type === "system" || doc.userId === userId);
}

export const PRIORITY_LABELS: Record<number, string> = {
  1: "Low",
  2: "Medium",
  3: "High",
  4: "Highest",
};

export function priorityLabel(priority: number): string {
  return PRIORITY_LABELS[priority] ?? "Medium";
}

export function validateTaskFields(fields: {
  title?: string;
  description?: string;
  dueDate?: number;
  priority?: number;
}): string | null {
  if (fields.title !== undefined) {
    const title = fields.title.trim();
    if (!title) {
      return "The task title can't be empty.";
    }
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
    !(Number.isInteger(fields.priority) && PRIORITY_LABELS[fields.priority])
  ) {
    return "Priority must be 1 (low), 2 (medium), 3 (high) or 4 (highest).";
  }
  return null;
}

/**
 * Loads a task or sub-task by an untrusted id string and returns it only
 * if it exists and belongs to `userId`. The error never says whether a
 * foreign id exists.
 */
export async function loadOwnedTask(
  db: OwnershipDb,
  userId: UserId,
  target: TaskTarget,
  rawId: string,
): Promise<Check<OwnedTask>> {
  const notFound = fail(
    `No ${target === "task" ? "task" : "sub-task"} with that id was found.`,
  );
  if (target === "task") {
    const id = db.normalizeId("todos", rawId);
    const doc = id ? await db.get(id) : null;
    return doc && isOwnedBy(doc, userId)
      ? { ok: true, value: { target, doc } }
      : notFound;
  }
  const id = db.normalizeId("subTodos", rawId);
  const doc = id ? await db.get(id) : null;
  return doc && isOwnedBy(doc, userId)
    ? { ok: true, value: { target, doc } }
    : notFound;
}

async function loadAssignableProject(
  db: OwnershipDb,
  userId: UserId,
  rawId: string,
): Promise<Check<Doc<"projects">>> {
  const id = db.normalizeId("projects", rawId);
  const doc = id ? await db.get(id) : null;
  return doc && isAssignable(doc, userId)
    ? { ok: true, value: doc }
    : fail("That project doesn't exist or isn't yours.");
}

async function loadAssignableLabel(
  db: OwnershipDb,
  userId: UserId,
  rawId: string,
): Promise<Check<Doc<"labels">>> {
  const id = db.normalizeId("labels", rawId);
  const doc = id ? await db.get(id) : null;
  return doc && isAssignable(doc, userId)
    ? { ok: true, value: doc }
    : fail("That label doesn't exist or isn't yours.");
}

type Of<A extends Proposal["action"]> = Extract<Proposal, { action: A }>;

export type CheckedProposal =
  | {
      action: "create_task";
      proposal: Of<"create_task">;
      project: Doc<"projects"> | null;
      label: Doc<"labels"> | null;
    }
  | {
      action: "create_subtask";
      proposal: Of<"create_subtask">;
      parent: Doc<"todos">;
    }
  | {
      action: "update_task";
      proposal: Of<"update_task">;
      task: OwnedTask;
      currentProject: Doc<"projects"> | null;
      project: Doc<"projects"> | null;
      label: Doc<"labels"> | null;
    }
  | {
      action: "set_completed";
      proposal: Of<"set_completed">;
      task: OwnedTask;
    }
  | { action: "delete_task"; proposal: Of<"delete_task">; task: OwnedTask };

/**
 * Validates a proposal against the signed-in user's data: field limits,
 * that every task/sub-task is theirs, and that projects/labels are theirs
 * or shared system rows. Used both to preview a proposal while the model
 * streams and again, inside the transaction, when the user confirms it.
 */
export async function checkProposal(
  db: OwnershipDb,
  userId: UserId,
  proposal: Proposal,
): Promise<Check<CheckedProposal>> {
  switch (proposal.action) {
    case "create_task": {
      const fieldError = validateTaskFields(proposal);
      if (fieldError) return fail(fieldError);
      let project: Doc<"projects"> | null = null;
      if (proposal.projectId) {
        const loaded = await loadAssignableProject(
          db,
          userId,
          proposal.projectId,
        );
        if (!loaded.ok) return loaded;
        project = loaded.value;
      }
      let label: Doc<"labels"> | null = null;
      if (proposal.labelId) {
        const loaded = await loadAssignableLabel(db, userId, proposal.labelId);
        if (!loaded.ok) return loaded;
        label = loaded.value;
      }
      return {
        ok: true,
        value: { action: "create_task", proposal, project, label },
      };
    }
    case "create_subtask": {
      const fieldError = validateTaskFields(proposal);
      if (fieldError) return fail(fieldError);
      const parent = await loadOwnedTask(
        db,
        userId,
        "task",
        proposal.parentTaskId,
      );
      if (!parent.ok) return parent;
      if (parent.value.target !== "task") return fail("Invalid parent task.");
      return {
        ok: true,
        value: { action: "create_subtask", proposal, parent: parent.value.doc },
      };
    }
    case "update_task": {
      const { changes } = proposal;
      const hasChange = Object.values(changes).some(
        (value) => value !== undefined,
      );
      if (!hasChange) return fail("The update doesn't change anything.");
      const fieldError = validateTaskFields(changes);
      if (fieldError) return fail(fieldError);
      const task = await loadOwnedTask(
        db,
        userId,
        proposal.target,
        proposal.taskId,
      );
      if (!task.ok) return task;
      if (
        task.value.target === "subtask" &&
        (changes.projectId !== undefined || changes.labelId !== undefined)
      ) {
        return fail(
          "Sub-tasks stay in their parent's project and label; move the parent task instead.",
        );
      }
      let project: Doc<"projects"> | null = null;
      let currentProject: Doc<"projects"> | null = null;
      if (changes.projectId !== undefined) {
        const loaded = await loadAssignableProject(
          db,
          userId,
          changes.projectId,
        );
        if (!loaded.ok) return loaded;
        project = loaded.value;
        currentProject = await db.get(task.value.doc.projectId);
      }
      let label: Doc<"labels"> | null = null;
      if (changes.labelId !== undefined) {
        const loaded = await loadAssignableLabel(db, userId, changes.labelId);
        if (!loaded.ok) return loaded;
        label = loaded.value;
      }
      return {
        ok: true,
        value: {
          action: "update_task",
          proposal,
          task: task.value,
          currentProject,
          project,
          label,
        },
      };
    }
    case "set_completed":
    case "delete_task": {
      const task = await loadOwnedTask(
        db,
        userId,
        proposal.target,
        proposal.taskId,
      );
      if (!task.ok) return task;
      return proposal.action === "set_completed"
        ? {
            ok: true,
            value: { action: "set_completed", proposal, task: task.value },
          }
        : {
            ok: true,
            value: { action: "delete_task", proposal, task: task.value },
          };
    }
    default: {
      const exhaustive: never = proposal;
      return fail(`Unknown action ${JSON.stringify(exhaustive)}`);
    }
  }
}

const kindLabel = (target: TaskTarget) =>
  target === "task" ? "task" : "sub-task";

/** Turns a checked proposal into the card the user confirms. */
export function describeProposal(
  checked: CheckedProposal,
  tzOffsetMinutes: number,
  extra: { subtaskCount?: number } = {},
): Omit<ProposalCard, "id"> {
  const date = (ms: number) => formatDueDate(ms, tzOffsetMinutes);
  switch (checked.action) {
    case "create_task": {
      const { proposal } = checked;
      const details: ProposalDetail[] = [
        { label: "Due", after: date(proposal.dueDate) },
        { label: "Priority", after: priorityLabel(proposal.priority) },
        { label: "Project", after: checked.project?.name ?? "Get Started" },
      ];
      if (checked.label)
        details.push({ label: "Label", after: checked.label.name });
      return {
        proposal,
        title: `Create task “${proposal.title.trim()}”`,
        details,
        destructive: false,
      };
    }
    case "create_subtask": {
      const { proposal, parent } = checked;
      return {
        proposal,
        title: `Add sub-task “${proposal.title.trim()}”`,
        details: [
          { label: "Under", after: parent.taskName },
          { label: "Due", after: date(proposal.dueDate) },
          { label: "Priority", after: priorityLabel(proposal.priority) },
        ],
        destructive: false,
      };
    }
    case "update_task": {
      const { proposal, task } = checked;
      const { doc } = task;
      const { changes } = proposal;
      const details: ProposalDetail[] = [];
      if (changes.title !== undefined)
        details.push({
          label: "Title",
          before: doc.taskName,
          after: changes.title.trim(),
        });
      if (changes.dueDate !== undefined)
        details.push({
          label: "Due",
          before: date(doc.dueDate),
          after: date(changes.dueDate),
        });
      if (changes.priority !== undefined)
        details.push({
          label: "Priority",
          before: priorityLabel(doc.priority),
          after: priorityLabel(changes.priority),
        });
      if (checked.project)
        details.push({
          label: "Project",
          before: checked.currentProject?.name,
          after: checked.project.name,
        });
      if (checked.label)
        details.push({ label: "Label", after: checked.label.name });
      if (changes.description !== undefined)
        details.push({
          label: "Description",
          after: changes.description || "(cleared)",
        });
      return {
        proposal,
        title: `Update ${kindLabel(task.target)} “${doc.taskName}”`,
        details,
        destructive: false,
      };
    }
    case "set_completed": {
      const { proposal, task } = checked;
      return {
        proposal,
        title: `${proposal.completed ? "Complete" : "Reopen"} ${kindLabel(task.target)} “${task.doc.taskName}”`,
        details: [{ label: "Due", after: date(task.doc.dueDate) }],
        destructive: false,
      };
    }
    case "delete_task": {
      const { proposal, task } = checked;
      const details: ProposalDetail[] = [
        { label: "Due", after: date(task.doc.dueDate) },
      ];
      if (extra.subtaskCount) {
        details.push({
          label: "Also deletes",
          after: `${extra.subtaskCount} sub-task${extra.subtaskCount === 1 ? "" : "s"}`,
        });
      }
      return {
        proposal,
        title: `Delete ${kindLabel(task.target)} “${task.doc.taskName}”`,
        details,
        destructive: true,
      };
    }
    default: {
      const exhaustive: never = checked;
      throw new Error(`Unknown proposal ${JSON.stringify(exhaustive)}`);
    }
  }
}
