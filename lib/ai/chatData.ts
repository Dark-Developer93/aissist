import { and, cosineDistance, eq, inArray, sql } from "drizzle-orm";

import type { AppDb } from "@/db/client";
import { labels, projects, subTodos, todos } from "@/db/schema";
import { dayBounds, dueDateToIsoDate } from "@/convex/lib/dates";
import type { SourceRef } from "@/convex/lib/assistant/protocol";
import type {
  Proposal,
  ProposalCard,
  TaskTarget,
} from "@/convex/lib/assistant/proposal";
import {
  checkProposal,
  describeProposal,
  loadOwnedTask,
  priorityLabel,
  type OwnershipDb,
} from "@/convex/lib/assistant/validation";
import {
  workspaceSubTodoFilter,
  workspaceTodoFilter,
  type AccessContext,
} from "@/lib/data/access";
import { listLabels } from "@/lib/data/labels";
import { listProjects } from "@/lib/data/projects";
import {
  serializeLabel,
  serializeProject,
  serializeSubTodo,
  serializeTodo,
} from "@/lib/data/serialize";
import { listSubTodosByParentId } from "@/lib/data/subTodos";
import { listTodos } from "@/lib/data/todos";
import type { SubTodoDto, TodoDto } from "@/lib/data/types";

// Neon read side of the assistant: the same results the Convex internal
// queries in convex/assistant/data.ts return, scoped to the request's
// workspace (the user's personal rows, or one org's rows).

type TableName = "todos" | "subTodos" | "projects" | "labels";

const ID_PREFIX: Record<TableName, string> = {
  todos: "todo_",
  subTodos: "sub_",
  projects: "proj_",
  labels: "lbl_",
};

function tableOf(id: string): TableName | null {
  const entry = (Object.entries(ID_PREFIX) as [TableName, string][]).find(
    ([, prefix]) => id.startsWith(prefix),
  );
  return entry ? entry[0] : null;
}

type WorkspaceRow = { userId: string | null; orgId: string | null };

/** True when a row belongs to the request's workspace. */
function inWorkspace(row: WorkspaceRow, access: AccessContext): boolean {
  return access.orgId
    ? row.orgId === access.orgId
    : row.orgId === null && row.userId === access.userId;
}

/**
 * Adapts Neon to the two Convex reader methods the shared proposal checks
 * use (`normalizeId`, `get`), returning rows in Convex doc shape. Rows
 * outside the workspace read as missing; rows inside it come back as the
 * caller's own (every org member may work on the org's tasks), so the
 * shared ownership checks pass only inside the workspace.
 */
export function neonOwnershipDb(db: AppDb, access: AccessContext): OwnershipDb {
  const own = <T extends { userId: string | null }>(doc: T) => ({
    ...doc,
    userId: access.userId,
  });
  const adapter = {
    normalizeId(table: TableName, rawId: string) {
      return typeof rawId === "string" && rawId.startsWith(ID_PREFIX[table])
        ? rawId
        : null;
    },
    async get(id: string) {
      switch (tableOf(id)) {
        case "todos": {
          const [row] = await db
            .select()
            .from(todos)
            .where(eq(todos.id, id))
            .limit(1);
          return row && inWorkspace(row, access)
            ? own(serializeTodo(row))
            : null;
        }
        case "subTodos": {
          const [row] = await db
            .select()
            .from(subTodos)
            .where(eq(subTodos.id, id))
            .limit(1);
          return row && inWorkspace(row, access)
            ? own(serializeSubTodo(row))
            : null;
        }
        case "projects": {
          const [row] = await db
            .select()
            .from(projects)
            .where(eq(projects.id, id))
            .limit(1);
          if (!row) return null;
          if (row.type === "system") return serializeProject(row);
          return inWorkspace(row, access) ? own(serializeProject(row)) : null;
        }
        case "labels": {
          const [row] = await db
            .select()
            .from(labels)
            .where(eq(labels.id, id))
            .limit(1);
          if (!row) return null;
          if (row.type === "system") return serializeLabel(row);
          return inWorkspace(row, access) ? own(serializeLabel(row)) : null;
        }
        default:
          return null;
      }
    },
  };
  return adapter as unknown as OwnershipDb;
}

async function projectNameMap(db: AppDb, access: AccessContext) {
  const list = await listProjects(db, access);
  return new Map(list.map((p) => [p._id, p.name]));
}

function summarize(
  doc: TodoDto | SubTodoDto,
  projectNames: Map<string, string>,
  tzOffsetMinutes: number,
) {
  const isSub = "parentId" in doc;
  return {
    id: doc._id,
    target: isSub ? ("subtask" as const) : ("task" as const),
    title: doc.taskName,
    description: doc.description ? doc.description.slice(0, 280) : undefined,
    due: dueDateToIsoDate(doc.dueDate, tzOffsetMinutes),
    priority: priorityLabel(doc.priority),
    project: projectNames.get(doc.projectId) ?? "Unknown",
    projectId: doc.projectId,
    completed: doc.isCompleted,
    parentId: isSub ? (doc as SubTodoDto).parentId : undefined,
  };
}

export async function listProjectsAndLabels(db: AppDb, access: AccessContext) {
  const [projectList, labelList] = await Promise.all([
    listProjects(db, access),
    listLabels(db, access),
  ]);
  return {
    projects: projectList.map((p) => ({
      id: p._id,
      name: p.name,
      shared: p.type === "system",
    })),
    labels: labelList.map((l) => ({
      id: l._id,
      name: l.name,
      shared: l.type === "system",
    })),
  };
}

export type TaskScope =
  | "open"
  | "today"
  | "overdue"
  | "upcoming"
  | "completed"
  | "all";

export async function listTasksForAssistant(
  db: AppDb,
  access: AccessContext,
  options: {
    scope: TaskScope;
    projectId?: string;
    limit: number;
    nowMs: number;
    tzOffsetMinutes: number;
  },
) {
  const [all, projectNames] = await Promise.all([
    listTodos(db, access),
    projectNameMap(db, access),
  ]);
  const { start, end } = dayBounds(options.nowMs, options.tzOffsetMinutes);
  const matches = all
    .filter(
      (todo) => !options.projectId || todo.projectId === options.projectId,
    )
    .filter((todo) => {
      switch (options.scope) {
        case "open":
          return !todo.isCompleted;
        case "today":
          return todo.dueDate >= start && todo.dueDate < end;
        case "overdue":
          return !todo.isCompleted && todo.dueDate < start;
        case "upcoming":
          return !todo.isCompleted && todo.dueDate >= end;
        case "completed":
          return todo.isCompleted;
        default:
          return true;
      }
    })
    .sort((a, b) => a.dueDate - b.dueDate);
  return {
    total: matches.length,
    tasks: matches
      .slice(0, Math.min(Math.max(options.limit, 1), 50))
      .map((todo) => summarize(todo, projectNames, options.tzOffsetMinutes)),
  };
}

export async function getTaskForAssistant(
  db: AppDb,
  access: AccessContext,
  target: TaskTarget,
  taskId: string,
  tzOffsetMinutes: number,
) {
  const loaded = await loadOwnedTask(
    neonOwnershipDb(db, access),
    access.userId as never,
    target,
    taskId,
  );
  if (!loaded.ok) return { error: loaded.error };
  const projectNames = await projectNameMap(db, access);
  const doc = loaded.value.doc as unknown as TodoDto | SubTodoDto;
  if (loaded.value.target === "subtask") {
    return {
      task: summarize(doc, projectNames, tzOffsetMinutes),
      subtasks: [],
    };
  }
  const subs = await listSubTodosByParentId(db, access, doc._id);
  return {
    task: summarize(doc, projectNames, tzOffsetMinutes),
    subtasks: subs.map((s) => summarize(s, projectNames, tzOffsetMinutes)),
  };
}

/** Validates a proposed write and describes it; nothing is written. */
export async function previewProposal(
  db: AppDb,
  access: AccessContext,
  proposal: Proposal,
  tzOffsetMinutes: number,
): Promise<
  { ok: true; card: Omit<ProposalCard, "id"> } | { ok: false; error: string }
> {
  const checked = await checkProposal(
    neonOwnershipDb(db, access),
    access.userId as never,
    proposal,
  );
  if (!checked.ok) return { ok: false, error: checked.error };
  let subtaskCount = 0;
  if (
    checked.value.action === "delete_task" &&
    checked.value.task.target === "task"
  ) {
    subtaskCount = (
      await listSubTodosByParentId(db, access, checked.value.task.doc._id)
    ).length;
  }
  return {
    ok: true,
    card: describeProposal(checked.value, tzOffsetMinutes, { subtaskCount }),
  };
}

/**
 * Cosine-similarity floor for a hit to count as relevant (same threshold
 * as the Convex path; see convex/assistant/retrieval.ts).
 */
export const MIN_RELEVANCE_SCORE = 0.6;
const PER_TABLE_LIMIT = 8;

export type RetrievedDoc = Omit<SourceRef, "index" | "cited"> & {
  description?: string;
  priority: number;
  projectName: string;
};

/** pgvector retrieval over the user's tasks and sub-tasks, best first. */
export async function retrieveTasksByVector(
  db: AppDb,
  access: AccessContext,
  vector: number[],
  options: { limit?: number; minScore?: number } = {},
): Promise<RetrievedDoc[]> {
  const limit = options.limit ?? 6;
  const minScore = options.minScore ?? MIN_RELEVANCE_SCORE;
  const todoDistance = cosineDistance(todos.embedding, vector);
  const subDistance = cosineDistance(subTodos.embedding, vector);
  const [todoHits, subHits] = await Promise.all([
    db
      .select({ id: todos.id, score: sql<number>`1 - (${todoDistance})` })
      .from(todos)
      .where(
        and(workspaceTodoFilter(access), sql`${todos.embedding} is not null`),
      )
      .orderBy(todoDistance)
      .limit(PER_TABLE_LIMIT),
    db
      .select({ id: subTodos.id, score: sql<number>`1 - (${subDistance})` })
      .from(subTodos)
      .where(
        and(
          workspaceSubTodoFilter(access),
          sql`${subTodos.embedding} is not null`,
        ),
      )
      .orderBy(subDistance)
      .limit(PER_TABLE_LIMIT),
  ]);
  const hits = [
    ...todoHits.map((h) => ({ ...h, table: "todos" as const })),
    ...subHits.map((h) => ({ ...h, table: "subTodos" as const })),
  ]
    .map((h) => ({ ...h, score: Number(h.score) }))
    .filter((h) => h.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
  if (hits.length === 0) return [];

  const todoIds = hits.filter((h) => h.table === "todos").map((h) => h.id);
  const subIds = hits.filter((h) => h.table === "subTodos").map((h) => h.id);
  const [todoRows, subRows, projectNames] = await Promise.all([
    todoIds.length
      ? db
          .select()
          .from(todos)
          .where(and(workspaceTodoFilter(access), inArray(todos.id, todoIds)))
      : Promise.resolve([]),
    subIds.length
      ? db
          .select()
          .from(subTodos)
          .where(
            and(workspaceSubTodoFilter(access), inArray(subTodos.id, subIds)),
          )
      : Promise.resolve([]),
    projectNameMap(db, access),
  ]);
  const parentIds = [...new Set(subRows.map((row) => row.parentId))];
  const parents = parentIds.length
    ? await db
        .select({ id: todos.id, taskName: todos.taskName })
        .from(todos)
        .where(and(workspaceTodoFilter(access), inArray(todos.id, parentIds)))
    : [];
  const parentTitles = new Map(parents.map((p) => [p.id, p.taskName]));
  const todoById = new Map(todoRows.map((row) => [row.id, row]));
  const subById = new Map(subRows.map((row) => [row.id, row]));

  return hits.flatMap((hit): RetrievedDoc[] => {
    if (hit.table === "todos") {
      const row = todoById.get(hit.id);
      if (!row) return [];
      return [
        {
          id: row.id,
          target: "task",
          title: row.taskName,
          description: row.description ?? undefined,
          projectId: row.projectId,
          projectName: projectNames.get(row.projectId) ?? "Unknown",
          dueDate: row.dueDate.getTime(),
          priority: row.priority,
          isCompleted: row.isCompleted,
          score: hit.score,
        },
      ];
    }
    const row = subById.get(hit.id);
    if (!row) return [];
    return [
      {
        id: row.id,
        target: "subtask",
        title: row.taskName,
        description: row.description ?? undefined,
        projectId: row.projectId,
        projectName: projectNames.get(row.projectId) ?? "Unknown",
        parentId: row.parentId,
        parentTitle: parentTitles.get(row.parentId),
        dueDate: row.dueDate.getTime(),
        priority: row.priority,
        isCompleted: row.isCompleted,
        score: hit.score,
      },
    ];
  });
}
