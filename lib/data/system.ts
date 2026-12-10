import { and, eq } from "drizzle-orm";

import type { AppDb } from "@/db/client";
import { labels, projects } from "@/db/schema";
import { createId } from "@/lib/ids";

export const DEFAULT_PROJECT_NAME = "Get Started";
export const DEFAULT_LABEL_NAME = "Get Started";
export const AI_LABEL_NAME = DEFAULT_LABEL_NAME;

export async function findSystemProject(db: AppDb, name: string) {
  const rows = await db
    .select()
    .from(projects)
    .where(and(eq(projects.type, "system"), eq(projects.name, name)))
    .limit(1);
  return rows[0] ?? null;
}

export async function findSystemLabel(db: AppDb, name: string) {
  const rows = await db
    .select()
    .from(labels)
    .where(and(eq(labels.type, "system"), eq(labels.name, name)))
    .limit(1);
  return rows[0] ?? null;
}

/** Ensure shared system project/label rows exist (idempotent). */
export async function ensureSystemDefaults(db: AppDb): Promise<void> {
  const [project, label] = await Promise.all([
    findSystemProject(db, DEFAULT_PROJECT_NAME),
    findSystemLabel(db, DEFAULT_LABEL_NAME),
  ]);
  if (!project) {
    await db.insert(projects).values({
      id: createId("proj"),
      userId: null,
      name: DEFAULT_PROJECT_NAME,
      type: "system",
    });
  }
  if (!label) {
    await db.insert(labels).values({
      id: createId("lbl"),
      userId: null,
      name: DEFAULT_LABEL_NAME,
      type: "system",
    });
  }
}
