#!/usr/bin/env tsx
/**
 * Phase 3: Convex → Neon import (idempotent, email-mapped users).
 *
 * Default mode is --dry-run (no writes). Do not point this at production
 * without an explicit --execute and Abdullah's approval.
 *
 * Expected input: a folder of JSON arrays from a Convex export / dump, e.g.
 *   export/users.json
 *   export/projects.json
 *   export/labels.json
 *   export/todos.json
 *   export/subTodos.json
 *   export/userPreferences.json
 *   export/aiCalls.json   (optional)
 *
 * Mapping: Convex `users` are matched to Better Auth `user` rows by email
 * (case-insensitive). Rows whose email has no Better Auth account are skipped.
 * System projects/labels (type=system) are upserted once via ensureSystemDefaults
 * and Convex system ids are remapped to the Neon system ids.
 *
 * Usage:
 *   yarn tsx scripts/migrate-convex-to-neon.ts --input ./export
 *   yarn tsx scripts/migrate-convex-to-neon.ts --input ./export --execute
 */

import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

import { and, eq } from "drizzle-orm";

import { getDb, hasDatabaseUrl, assertRuntimeDatabase } from "../db/client";
import {
  aiCalls,
  labels,
  projects,
  subTodos,
  todos,
  user,
  userPreferences,
} from "../db/schema";
import { createId } from "../lib/ids";
import {
  DEFAULT_LABEL_NAME,
  DEFAULT_PROJECT_NAME,
  ensureSystemDefaults,
  findSystemLabel,
  findSystemProject,
} from "../lib/data/system";

type ConvexUser = {
  _id: string;
  email: string;
  name?: string;
};

type ConvexOwned = {
  _id: string;
  userId: string | null;
  name: string;
  type: "user" | "system";
};

type ConvexTodo = {
  _id: string;
  userId: string;
  projectId: string;
  labelId: string;
  taskName: string;
  description?: string;
  dueDate: number;
  priority: number;
  isCompleted: boolean;
  planOrder?: number;
  embedding?: number[];
};

type ConvexSubTodo = ConvexTodo & { parentId: string };

type ConvexPrefs = {
  _id: string;
  userId: string;
  theme?: "light" | "dark" | "system";
  weekStartDay?: number;
  timeZone?: string;
  defaultLandingPage?: "inbox" | "today";
  autoSuggestOnNewTasks?: boolean;
  duplicateDetection?: boolean;
};

type ConvexAiCall = {
  _id: string;
  userId: string;
  feature: string;
  operation: "generate" | "embed";
  model: string;
  status: string;
  errorCode?: string;
  attempts: number;
  fallbackUsed: boolean;
  latencyMs: number;
  inputTokens?: number;
  outputTokens?: number;
  costMicroUsd?: number;
  credits?: number;
  _creationTime?: number;
};

type Args = {
  input: string;
  execute: boolean;
};

function parseArgs(argv: string[]): Args {
  let input = "";
  let execute = false;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--input") {
      input = argv[i + 1] ?? "";
      i += 1;
    } else if (arg === "--execute") {
      execute = true;
    } else if (arg === "--dry-run") {
      execute = false;
    }
  }
  if (!input) {
    throw new Error(
      "Usage: tsx scripts/migrate-convex-to-neon.ts --input <export-dir> [--dry-run|--execute]",
    );
  }
  return { input, execute };
}

function loadJsonArray<T>(dir: string, name: string): T[] {
  const path = join(dir, name);
  if (!existsSync(path)) return [];
  const raw = JSON.parse(readFileSync(path, "utf8")) as unknown;
  if (!Array.isArray(raw)) {
    throw new Error(`${name} must be a JSON array`);
  }
  return raw as T[];
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const mode = args.execute ? "EXECUTE" : "DRY-RUN";
  // eslint-disable-next-line no-console
  console.log(`[migrate-convex-to-neon] mode=${mode} input=${args.input}`);

  const convexUsers = loadJsonArray<ConvexUser>(args.input, "users.json");
  const convexProjects = loadJsonArray<ConvexOwned>(args.input, "projects.json");
  const convexLabels = loadJsonArray<ConvexOwned>(args.input, "labels.json");
  const convexTodos = loadJsonArray<ConvexTodo>(args.input, "todos.json");
  const convexSubTodos = loadJsonArray<ConvexSubTodo>(
    args.input,
    "subTodos.json",
  );
  const convexPrefs = loadJsonArray<ConvexPrefs>(
    args.input,
    "userPreferences.json",
  );
  const convexAiCalls = loadJsonArray<ConvexAiCall>(args.input, "aiCalls.json");

  if (!hasDatabaseUrl()) {
    throw new Error(
      "DATABASE_URL is required even for dry-run (reads Better Auth users for email mapping).",
    );
  }
  assertRuntimeDatabase();
  const db = getDb();

  const authUsers = await db.select().from(user);
  const authByEmail = new Map(
    authUsers.map((row) => [normalizeEmail(row.email), row]),
  );

  const userIdMap = new Map<string, string>();
  let usersMapped = 0;
  let usersSkipped = 0;
  for (const cu of convexUsers) {
    const email = normalizeEmail(cu.email ?? "");
    const match = email ? authByEmail.get(email) : undefined;
    if (!match) {
      usersSkipped += 1;
      // eslint-disable-next-line no-console
      console.warn(`  skip user ${cu._id} (${cu.email}) — no Better Auth user`);
      continue;
    }
    userIdMap.set(cu._id, match.id);
    usersMapped += 1;
  }

  await ensureSystemDefaults(db);
  const [systemProject, systemLabel] = await Promise.all([
    findSystemProject(db, DEFAULT_PROJECT_NAME),
    findSystemLabel(db, DEFAULT_LABEL_NAME),
  ]);
  if (!systemProject || !systemLabel) {
    throw new Error("System defaults missing after ensureSystemDefaults");
  }

  const projectIdMap = new Map<string, string>();
  const labelIdMap = new Map<string, string>();
  for (const row of convexProjects) {
    if (row.type === "system") {
      projectIdMap.set(row._id, systemProject.id);
    }
  }
  for (const row of convexLabels) {
    if (row.type === "system") {
      labelIdMap.set(row._id, systemLabel.id);
    }
  }

  let projectsUpserted = 0;
  let labelsUpserted = 0;
  let todosUpserted = 0;
  let subTodosUpserted = 0;
  let prefsUpserted = 0;
  let aiCallsUpserted = 0;

  const plan = {
    usersMapped,
    usersSkipped,
    projects: convexProjects.filter((p) => p.type === "user").length,
    labels: convexLabels.filter((l) => l.type === "user").length,
    todos: convexTodos.length,
    subTodos: convexSubTodos.length,
    preferences: convexPrefs.length,
    aiCalls: convexAiCalls.length,
  };
  // eslint-disable-next-line no-console
  console.log("[plan]", plan);

  if (!args.execute) {
    // eslint-disable-next-line no-console
    console.log(
      "Dry-run complete. Re-run with --execute to write (after reviewing skips).",
    );
    return;
  }

  for (const row of convexProjects) {
    if (row.type === "system") continue;
    if (!row.userId || !userIdMap.has(row.userId)) continue;
    const neonUserId = userIdMap.get(row.userId)!;
    const existing = await db
      .select()
      .from(projects)
      .where(
        and(
          eq(projects.userId, neonUserId),
          eq(projects.name, row.name),
          eq(projects.type, "user"),
        ),
      )
      .limit(1);
    let id = existing[0]?.id;
    if (!id) {
      id = createId("proj");
      await db.insert(projects).values({
        id,
        userId: neonUserId,
        name: row.name,
        type: "user",
      });
      projectsUpserted += 1;
    }
    projectIdMap.set(row._id, id);
  }

  for (const row of convexLabels) {
    if (row.type === "system") continue;
    if (!row.userId || !userIdMap.has(row.userId)) continue;
    const neonUserId = userIdMap.get(row.userId)!;
    const existing = await db
      .select()
      .from(labels)
      .where(
        and(
          eq(labels.userId, neonUserId),
          eq(labels.name, row.name),
          eq(labels.type, "user"),
        ),
      )
      .limit(1);
    let id = existing[0]?.id;
    if (!id) {
      id = createId("lbl");
      await db.insert(labels).values({
        id,
        userId: neonUserId,
        name: row.name,
        type: "user",
      });
      labelsUpserted += 1;
    }
    labelIdMap.set(row._id, id);
  }

  const todoIdMap = new Map<string, string>();
  for (const row of convexTodos) {
    const neonUserId = userIdMap.get(row.userId);
    const projectId = projectIdMap.get(row.projectId);
    const labelId = labelIdMap.get(row.labelId);
    if (!neonUserId || !projectId || !labelId) continue;

    const existing = await db
      .select()
      .from(todos)
      .where(
        and(
          eq(todos.userId, neonUserId),
          eq(todos.taskName, row.taskName),
          eq(todos.projectId, projectId),
        ),
      )
      .limit(1);
    let id = existing[0]?.id;
    if (!id) {
      id = createId("todo");
      await db.insert(todos).values({
        id,
        userId: neonUserId,
        projectId,
        labelId,
        taskName: row.taskName,
        description: row.description,
        dueDate: new Date(row.dueDate),
        priority: row.priority,
        isCompleted: row.isCompleted,
        planOrder: row.planOrder,
        embedding: row.embedding ?? null,
      });
      todosUpserted += 1;
    }
    todoIdMap.set(row._id, id);
  }

  for (const row of convexSubTodos) {
    const neonUserId = userIdMap.get(row.userId);
    const projectId = projectIdMap.get(row.projectId);
    const labelId = labelIdMap.get(row.labelId);
    const parentId = todoIdMap.get(row.parentId);
    if (!neonUserId || !projectId || !labelId || !parentId) continue;

    const existing = await db
      .select()
      .from(subTodos)
      .where(
        and(
          eq(subTodos.userId, neonUserId),
          eq(subTodos.parentId, parentId),
          eq(subTodos.taskName, row.taskName),
        ),
      )
      .limit(1);
    if (existing[0]) continue;
    await db.insert(subTodos).values({
      id: createId("sub"),
      userId: neonUserId,
      projectId,
      labelId,
      parentId,
      taskName: row.taskName,
      description: row.description,
      dueDate: new Date(row.dueDate),
      priority: row.priority,
      isCompleted: row.isCompleted,
      embedding: row.embedding ?? null,
    });
    subTodosUpserted += 1;
  }

  for (const row of convexPrefs) {
    const neonUserId = userIdMap.get(row.userId);
    if (!neonUserId) continue;
    const existing = await db
      .select()
      .from(userPreferences)
      .where(eq(userPreferences.userId, neonUserId))
      .limit(1);
    if (existing[0]) continue;
    await db.insert(userPreferences).values({
      id: createId("pref"),
      userId: neonUserId,
      theme: row.theme ?? "system",
      weekStartDay: row.weekStartDay ?? 0,
      timeZone: row.timeZone ?? "UTC",
      defaultLandingPage: row.defaultLandingPage ?? "inbox",
      autoSuggestOnNewTasks: row.autoSuggestOnNewTasks ?? true,
      duplicateDetection: row.duplicateDetection ?? true,
    });
    prefsUpserted += 1;
  }

  for (const row of convexAiCalls) {
    const neonUserId = userIdMap.get(row.userId);
    if (!neonUserId) continue;
    const existing = await db
      .select()
      .from(aiCalls)
      .where(eq(aiCalls.id, `import_${row._id}`))
      .limit(1);
    if (existing[0]) continue;
    await db.insert(aiCalls).values({
      id: `import_${row._id}`,
      userId: neonUserId,
      feature: row.feature as (typeof aiCalls.$inferInsert)["feature"],
      operation: row.operation,
      model: row.model,
      status: row.status as (typeof aiCalls.$inferInsert)["status"],
      errorCode: row.errorCode,
      attempts: row.attempts,
      fallbackUsed: row.fallbackUsed,
      latencyMs: row.latencyMs,
      inputTokens: row.inputTokens,
      outputTokens: row.outputTokens,
      costMicroUsd: row.costMicroUsd,
      credits: row.credits,
      createdAt: row._creationTime
        ? new Date(row._creationTime)
        : new Date(),
    });
    aiCallsUpserted += 1;
  }

  // eslint-disable-next-line no-console
  console.log("[wrote]", {
    projectsUpserted,
    labelsUpserted,
    todosUpserted,
    subTodosUpserted,
    prefsUpserted,
    aiCallsUpserted,
  });
}

main().catch((error) => {
  // eslint-disable-next-line no-console
  console.error(error);
  process.exitCode = 1;
});
