import { and, eq } from "drizzle-orm";

import type { AppDb } from "@/db/client";
import { projects, todos } from "@/db/schema";
import { createId } from "@/lib/ids";

import type { AccessContext } from "./access";
import { workspaceTodoFilter } from "./access";
import { deleteOwnedSubTodosForProject } from "./lifecycle";
import {
  getAccessibleProject,
  getWritableProject,
  listAccessibleProjects,
} from "./ownership";
import { serializeProject } from "./serialize";
import { DEFAULT_PROJECT_NAME, findSystemProject } from "./system";
import { deleteTodo } from "./todos";
import type { ProjectDto } from "./types";

export async function listProjects(
  db: AppDb,
  access: AccessContext,
): Promise<ProjectDto[]> {
  const rows = await listAccessibleProjects(db, access);
  return rows.map(serializeProject);
}

export async function getProjectById(
  db: AppDb,
  access: AccessContext,
  projectId: string,
): Promise<ProjectDto | null> {
  const row = await getAccessibleProject(db, projectId, access);
  return row ? serializeProject(row) : null;
}

export async function getDefaultProject(db: AppDb): Promise<ProjectDto | null> {
  const row = await findSystemProject(db, DEFAULT_PROJECT_NAME);
  return row ? serializeProject(row) : null;
}

export async function createProject(
  db: AppDb,
  access: AccessContext,
  name: string,
): Promise<string> {
  const id = createId("proj");
  await db.insert(projects).values({
    id,
    userId: access.userId,
    orgId: access.orgId,
    createdBy: access.userId,
    name,
    type: "user",
  });
  return id;
}

export class ProjectHasTasksError extends Error {
  readonly code = "PROJECT_HAS_TASKS" as const;

  constructor() {
    super(
      "Project still has tasks. Delete with ?withTasks=1 to remove the project and its tasks.",
    );
    this.name = "ProjectHasTasksError";
  }
}

export async function deleteProject(
  db: AppDb,
  access: AccessContext,
  projectId: string,
): Promise<string | null> {
  const project = await getWritableProject(db, projectId, access);
  if (!project) return null;

  const taskRows = await db
    .select({ id: todos.id })
    .from(todos)
    .where(and(eq(todos.projectId, projectId), workspaceTodoFilter(access)))
    .limit(1);
  if (taskRows.length > 0) {
    throw new ProjectHasTasksError();
  }

  await deleteOwnedSubTodosForProject(db, projectId, access);
  await db.delete(projects).where(eq(projects.id, projectId));
  return projectId;
}

export async function deleteProjectAndItsTasks(
  db: AppDb,
  access: AccessContext,
  projectId: string,
): Promise<void> {
  const project = await getWritableProject(db, projectId, access);
  if (!project) {
    throw new Error("Project not found");
  }
  const taskRows = await db
    .select()
    .from(todos)
    .where(and(eq(todos.projectId, projectId), workspaceTodoFilter(access)));
  const results = await Promise.allSettled(
    taskRows.map((task) => deleteTodo(db, access, task.id)),
  );
  const failed = results.filter(
    (r) => r.status === "rejected" || r.value === null,
  ).length;
  if (failed > 0) {
    throw new Error(
      `Failed to delete ${failed} of ${taskRows.length} tasks; the project was not deleted`,
    );
  }
  const deleted = await deleteProject(db, access, projectId);
  if (!deleted) {
    throw new Error("Could not delete the project");
  }
}
