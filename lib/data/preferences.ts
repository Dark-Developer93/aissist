import { eq } from "drizzle-orm";

import type { AppDb } from "@/db/client";
import {
  labels,
  projects,
  subTodos,
  todos,
  userPreferences,
} from "@/db/schema";
import { createId } from "@/lib/ids";
import {
  applyPreferencesPatch,
  buildUserDataExport,
  resolvePreferences,
  type PreferencesPatch,
  type UserDataExport,
  type UserPreferences,
} from "@/lib/preferences";

import { getOwnedUserPreferences } from "./ownership";
import {
  serializeLabel,
  serializeProject,
  serializeSubTodo,
  serializeTodo,
} from "./serialize";

export async function getPreferences(
  db: AppDb,
  userId: string,
): Promise<UserPreferences> {
  const stored = await getOwnedUserPreferences(db, userId);
  return resolvePreferences(stored);
}

export async function updatePreferences(
  db: AppDb,
  userId: string,
  patch: PreferencesPatch,
): Promise<UserPreferences> {
  const existing = await getOwnedUserPreferences(db, userId);
  const current = resolvePreferences(existing);
  const next = applyPreferencesPatch(current, patch);

  if (existing) {
    await db
      .update(userPreferences)
      .set({
        theme: next.theme,
        weekStartDay: next.weekStartDay,
        timeZone: next.timeZone,
        defaultLandingPage: next.defaultLandingPage,
        autoSuggestOnNewTasks: next.autoSuggestOnNewTasks,
        duplicateDetection: next.duplicateDetection,
        updatedAt: new Date(),
      })
      .where(eq(userPreferences.id, existing.id));
    return next;
  }

  await db.insert(userPreferences).values({
    id: createId("pref"),
    userId,
    theme: next.theme,
    weekStartDay: next.weekStartDay,
    timeZone: next.timeZone,
    defaultLandingPage: next.defaultLandingPage,
    autoSuggestOnNewTasks: next.autoSuggestOnNewTasks,
    duplicateDetection: next.duplicateDetection,
  });
  return next;
}

export async function exportUserData(
  db: AppDb,
  userId: string,
): Promise<UserDataExport> {
  const storedPrefs = await getOwnedUserPreferences(db, userId);
  const preferences = resolvePreferences(storedPrefs);

  const [
    userProjects,
    systemProjects,
    userLabels,
    systemLabels,
    todoRows,
    subRows,
  ] = await Promise.all([
    db.select().from(projects).where(eq(projects.userId, userId)),
    db.select().from(projects).where(eq(projects.type, "system")),
    db.select().from(labels).where(eq(labels.userId, userId)),
    db.select().from(labels).where(eq(labels.type, "system")),
    db.select().from(todos).where(eq(todos.userId, userId)),
    db.select().from(subTodos).where(eq(subTodos.userId, userId)),
  ]);

  return buildUserDataExport({
    userId,
    preferences,
    projects: [...systemProjects, ...userProjects].map(serializeProject),
    labels: [...systemLabels, ...userLabels].map(serializeLabel),
    todos: todoRows.map(serializeTodo),
    subTodos: subRows.map(serializeSubTodo),
  });
}
