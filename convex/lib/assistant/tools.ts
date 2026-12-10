import type { FunctionDeclaration } from "@google/genai";
import { z } from "zod";

import { isoDateToDueDate } from "../dates";
import {
  DESCRIPTION_MAX_LENGTH,
  TITLE_MAX_LENGTH,
  type Proposal,
} from "./proposal";

// Tools the assistant model can call. Read tools run on the server right
// away (scoped to the signed-in user). Write tools never run from the
// model: they become proposals the user has to confirm.

export const READ_TOOLS = [
  "list_projects",
  "list_tasks",
  "search_tasks",
  "get_task",
] as const;
export const WRITE_TOOLS = [
  "create_task",
  "create_subtask",
  "update_task",
  "complete_task",
  "delete_task",
] as const;
export type ReadToolName = (typeof READ_TOOLS)[number];
export type WriteToolName = (typeof WRITE_TOOLS)[number];

export const TASK_SCOPES = [
  "open",
  "today",
  "overdue",
  "upcoming",
  "completed",
  "all",
] as const;
export type TaskScope = (typeof TASK_SCOPES)[number];

const id = z.string().trim().min(1).max(64);
const target = z.enum(["task", "subtask"]).default("task");
const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use the YYYY-MM-DD format");
const title = z.string().trim().min(1).max(TITLE_MAX_LENGTH);
const description = z.string().max(DESCRIPTION_MAX_LENGTH);
const priority = z.number().int().min(1).max(4);

const schemas = {
  list_projects: z.object({}).strict(),
  list_tasks: z
    .object({
      scope: z.enum(TASK_SCOPES).default("open"),
      projectId: id.optional(),
      limit: z.number().int().min(1).max(50).default(25),
    })
    .strict(),
  search_tasks: z.object({ query: z.string().trim().min(1).max(300) }).strict(),
  get_task: z.object({ taskId: id, target }).strict(),
  create_task: z
    .object({
      title,
      description: description.optional(),
      dueDate: isoDate,
      priority: priority.default(2),
      projectId: id.optional(),
      labelId: id.optional(),
    })
    .strict(),
  create_subtask: z
    .object({
      parentTaskId: id,
      title,
      description: description.optional(),
      dueDate: isoDate,
      priority: priority.default(2),
    })
    .strict(),
  update_task: z
    .object({
      taskId: id,
      target,
      title: title.optional(),
      description: description.optional(),
      dueDate: isoDate.optional(),
      priority: priority.optional(),
      projectId: id.optional(),
      labelId: id.optional(),
    })
    .strict(),
  complete_task: z
    .object({ taskId: id, target, completed: z.boolean().default(true) })
    .strict(),
  delete_task: z.object({ taskId: id, target }).strict(),
} satisfies Record<ReadToolName | WriteToolName, z.ZodTypeAny>;

export type ReadCall =
  | { tool: "list_projects" }
  | ({ tool: "list_tasks" } & z.output<typeof schemas.list_tasks>)
  | ({ tool: "search_tasks" } & z.output<typeof schemas.search_tasks>)
  | ({ tool: "get_task" } & z.output<typeof schemas.get_task>);

export type ParsedToolCall =
  | { ok: true; kind: "read"; call: ReadCall }
  | { ok: true; kind: "write"; proposal: Proposal }
  | { ok: false; error: string };

function zodMessage(error: z.ZodError): string {
  return error.issues
    .map((issue) => `${issue.path.join(".") || "args"}: ${issue.message}`)
    .join("; ");
}

function toDueDate(iso: string, tzOffsetMinutes: number): number | string {
  const dueDate = isoDateToDueDate(iso, tzOffsetMinutes);
  return dueDate ?? `"${iso}" is not a real calendar date`;
}

/**
 * Validates a function call coming back from the model. The model's
 * arguments are untrusted input: unknown tools, unknown fields, bad ids,
 * out-of-range priorities and impossible dates are all rejected here,
 * before anything touches the database. (Ownership is checked later, in
 * Convex, against the signed-in user.)
 */
export function parseToolCall(
  name: string,
  rawArgs: unknown,
  tzOffsetMinutes: number,
): ParsedToolCall {
  if (!(name in schemas)) {
    return { ok: false, error: `Unknown tool "${name}"` };
  }
  const args = rawArgs ?? {};
  switch (name as ReadToolName | WriteToolName) {
    case "list_projects": {
      const parsed = schemas.list_projects.safeParse(args);
      return parsed.success
        ? { ok: true, kind: "read", call: { tool: "list_projects" } }
        : { ok: false, error: zodMessage(parsed.error) };
    }
    case "list_tasks": {
      const parsed = schemas.list_tasks.safeParse(args);
      return parsed.success
        ? {
            ok: true,
            kind: "read",
            call: { tool: "list_tasks", ...parsed.data },
          }
        : { ok: false, error: zodMessage(parsed.error) };
    }
    case "search_tasks": {
      const parsed = schemas.search_tasks.safeParse(args);
      return parsed.success
        ? {
            ok: true,
            kind: "read",
            call: { tool: "search_tasks", ...parsed.data },
          }
        : { ok: false, error: zodMessage(parsed.error) };
    }
    case "get_task": {
      const parsed = schemas.get_task.safeParse(args);
      return parsed.success
        ? { ok: true, kind: "read", call: { tool: "get_task", ...parsed.data } }
        : { ok: false, error: zodMessage(parsed.error) };
    }
    case "create_task": {
      const parsed = schemas.create_task.safeParse(args);
      if (!parsed.success)
        return { ok: false, error: zodMessage(parsed.error) };
      const dueDate = toDueDate(parsed.data.dueDate, tzOffsetMinutes);
      if (typeof dueDate === "string") return { ok: false, error: dueDate };
      return {
        ok: true,
        kind: "write",
        proposal: {
          action: "create_task",
          title: parsed.data.title,
          description: parsed.data.description,
          dueDate,
          priority: parsed.data.priority,
          projectId: parsed.data.projectId,
          labelId: parsed.data.labelId,
        },
      };
    }
    case "create_subtask": {
      const parsed = schemas.create_subtask.safeParse(args);
      if (!parsed.success)
        return { ok: false, error: zodMessage(parsed.error) };
      const dueDate = toDueDate(parsed.data.dueDate, tzOffsetMinutes);
      if (typeof dueDate === "string") return { ok: false, error: dueDate };
      return {
        ok: true,
        kind: "write",
        proposal: {
          action: "create_subtask",
          parentTaskId: parsed.data.parentTaskId,
          title: parsed.data.title,
          description: parsed.data.description,
          dueDate,
          priority: parsed.data.priority,
        },
      };
    }
    case "update_task": {
      const parsed = schemas.update_task.safeParse(args);
      if (!parsed.success)
        return { ok: false, error: zodMessage(parsed.error) };
      const { taskId, target: kind, dueDate: isoDue, ...rest } = parsed.data;
      let dueDate: number | undefined;
      if (isoDue !== undefined) {
        const converted = toDueDate(isoDue, tzOffsetMinutes);
        if (typeof converted === "string")
          return { ok: false, error: converted };
        dueDate = converted;
      }
      const changes = { ...rest, dueDate };
      if (Object.values(changes).every((value) => value === undefined)) {
        return {
          ok: false,
          error: "update_task needs at least one field to change",
        };
      }
      return {
        ok: true,
        kind: "write",
        proposal: { action: "update_task", target: kind, taskId, changes },
      };
    }
    case "complete_task": {
      const parsed = schemas.complete_task.safeParse(args);
      if (!parsed.success)
        return { ok: false, error: zodMessage(parsed.error) };
      return {
        ok: true,
        kind: "write",
        proposal: {
          action: "set_completed",
          target: parsed.data.target,
          taskId: parsed.data.taskId,
          completed: parsed.data.completed,
        },
      };
    }
    case "delete_task": {
      const parsed = schemas.delete_task.safeParse(args);
      if (!parsed.success)
        return { ok: false, error: zodMessage(parsed.error) };
      return {
        ok: true,
        kind: "write",
        proposal: {
          action: "delete_task",
          target: parsed.data.target,
          taskId: parsed.data.taskId,
        },
      };
    }
    default:
      return { ok: false, error: `Unknown tool "${name}"` };
  }
}

const targetSchema = {
  type: "string",
  enum: ["task", "subtask"],
  description:
    "Whether the id is a top-level task or a sub-task. Defaults to task.",
};
const isoDateSchema = {
  type: "string",
  description: "Due date as YYYY-MM-DD in the user's timezone.",
};
const prioritySchema = {
  type: "integer",
  minimum: 1,
  maximum: 4,
  description: "1 = low, 2 = medium, 3 = high, 4 = highest.",
};

/** Declarations sent to Gemini (JSON Schema, mirrors the zod schemas above). */
export const TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "list_projects",
    description: "List the user's projects and labels with their ids.",
    parametersJsonSchema: { type: "object", properties: {} },
  },
  {
    name: "list_tasks",
    description:
      "List the user's tasks. Use this to find task ids before proposing changes.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        scope: {
          type: "string",
          enum: [...TASK_SCOPES],
          description:
            "open = not completed (default), today = due today, overdue = due before today and open, upcoming = due after today, completed, all.",
        },
        projectId: {
          type: "string",
          description: "Only tasks in this project.",
        },
        limit: { type: "integer", minimum: 1, maximum: 50 },
      },
    },
  },
  {
    name: "search_tasks",
    description:
      "Semantic search over the user's tasks and sub-tasks. Use for fuzzy references like 'the design review thing'.",
    parametersJsonSchema: {
      type: "object",
      properties: { query: { type: "string" } },
      required: ["query"],
    },
  },
  {
    name: "get_task",
    description: "Get one task with its sub-tasks, or one sub-task.",
    parametersJsonSchema: {
      type: "object",
      properties: { taskId: { type: "string" }, target: targetSchema },
      required: ["taskId"],
    },
  },
  {
    name: "create_task",
    description: "Propose creating a task. The user must confirm it.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        title: { type: "string", maxLength: TITLE_MAX_LENGTH },
        description: { type: "string" },
        dueDate: isoDateSchema,
        priority: prioritySchema,
        projectId: {
          type: "string",
          description: "Id from list_projects. Omit for the default project.",
        },
        labelId: {
          type: "string",
          description: "Id from list_projects. Omit for the default label.",
        },
      },
      required: ["title", "dueDate"],
    },
  },
  {
    name: "create_subtask",
    description:
      "Propose adding a sub-task under an existing task. The user must confirm it.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        parentTaskId: { type: "string" },
        title: { type: "string", maxLength: TITLE_MAX_LENGTH },
        description: { type: "string" },
        dueDate: isoDateSchema,
        priority: prioritySchema,
      },
      required: ["parentTaskId", "title", "dueDate"],
    },
  },
  {
    name: "update_task",
    description:
      "Propose changing one task or sub-task. Only include the fields that change. Call once per task. The user must confirm it.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        taskId: { type: "string" },
        target: targetSchema,
        title: { type: "string", maxLength: TITLE_MAX_LENGTH },
        description: { type: "string" },
        dueDate: isoDateSchema,
        priority: prioritySchema,
        projectId: { type: "string" },
        labelId: { type: "string" },
      },
      required: ["taskId"],
    },
  },
  {
    name: "complete_task",
    description:
      "Propose marking a task or sub-task as done (or not done). The user must confirm it.",
    parametersJsonSchema: {
      type: "object",
      properties: {
        taskId: { type: "string" },
        target: targetSchema,
        completed: { type: "boolean", description: "Defaults to true." },
      },
      required: ["taskId"],
    },
  },
  {
    name: "delete_task",
    description:
      "Propose deleting a task (and its sub-tasks) or a sub-task. The user must confirm it.",
    parametersJsonSchema: {
      type: "object",
      properties: { taskId: { type: "string" }, target: targetSchema },
      required: ["taskId"],
    },
  },
];
