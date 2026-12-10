import type { AppDb } from "@/db/client";
import { labels } from "@/db/schema";
import { createId } from "@/lib/ids";

import { getReadableLabel, listReadableLabels } from "./ownership";
import { serializeLabel } from "./serialize";
import type { LabelDto } from "./types";
import { DEFAULT_LABEL_NAME, findSystemLabel } from "./system";

export async function listLabels(
  db: AppDb,
  userId: string,
): Promise<LabelDto[]> {
  const rows = await listReadableLabels(db, userId);
  return rows.map(serializeLabel);
}

export async function getLabelById(
  db: AppDb,
  userId: string,
  labelId: string,
): Promise<LabelDto | null> {
  const row = await getReadableLabel(db, labelId, userId);
  return row ? serializeLabel(row) : null;
}

export async function getDefaultLabel(db: AppDb): Promise<LabelDto | null> {
  const row = await findSystemLabel(db, DEFAULT_LABEL_NAME);
  return row ? serializeLabel(row) : null;
}

export async function createLabel(
  db: AppDb,
  userId: string,
  name: string,
): Promise<string> {
  const id = createId("lbl");
  await db.insert(labels).values({
    id,
    userId,
    name,
    type: "user",
  });
  return id;
}
