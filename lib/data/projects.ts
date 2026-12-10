import { and, eq } from "drizzle-orm";

import type { AppDb } from "@/db/client";
import { projects, todos } from "@/db/schema";
import { createId } from "@/lib/ids";

import { deleteOwnedSubTodosForProject } from "./lifecycle";
import {
  getOwnedUserProject,
  getReadableProject,
  listReadableProjects,
} from "./ownership";
import { serializeProject } from "./serialize";
import { DEFAULT_PROJECT_NAME, findSystemProject } from "./system";
import { deleteTodo } from "./todos";
import type { ProjectDto } from "./types";

export async function listProjects(
  db: AppDb,
  userId: string,
): Promise<ProjectDto[]> {
  const rows = await listReadableProjects(db, userId);
  return rows.map(serializeProject);
}

export async function getProjectById(
  db: AppDb,
  userId: string,
  projectId: string,
): Promise<ProjectDto | null> {
  const row = await getReadableProject(db, projectId, userId);
  return row ? serializeProject(row) : null;
}

export async function getDefaultProject(db: AppDb): Promise<ProjectDto | null> {
  const row = await findSystemProject(db, DEFAULT_PROJECT_NAME);
  return row ? serializeProject(row) : null;
}

export async function createProject(
  db: AppDb,
  userId: string,
  name: string,
): Promise<string> {
  const id = createId("proj");
  await db.insert(projects).values({
    id,
    userId,
    name,
    type: "user",
  });
  return id;
}

export async function deleteProject(
  db: AppDb,
  userId: string,
  projectId: string,
): Promise<string | null> {
  const project = await getOwnedUserProject(db, projectId, userId);
  if (!project) return null;
  await deleteOwnedSubTodosForProject(db, projectId, userId);
  await db.delete(projects).where(eq(projects.id, projectId));
  return projectId;
}

export async function deleteProjectAndItsTasks(
  db: AppDb,
  userId: string,
  projectId: string,
): Promise<void> {
  const project = await getOwnedUserProject(db, projectId, userId);
  if (!project) {
    throw new Error("Project not found");
  }
  const taskRows = await db
    .select()
    .from(todos)
    .where(and(eq(todos.projectId, projectId), eq(todos.userId, userId)));
  const results = await Promise.allSettled(
    taskRows.map((task) => deleteTodo(db, userId, task.id)),
  );
  const failed = results.filter(
    (r) => r.status === "rejected" || r.value === null,
  ).length;
  if (failed > 0) {
    throw new Error(
      `Failed to delete ${failed} of ${taskRows.length} tasks; the project was not deleted`,
    );
  }
  const deleted = await deleteProject(db, userId, projectId);
  if (!deleted) {
    throw new Error("Could not delete the project");
  }
}
