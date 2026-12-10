import { randomUUID } from "crypto";

/** Opaque text primary keys for Neon rows (replaces Convex document ids). */
export function createId(prefix?: string): string {
  const id = randomUUID().replace(/-/g, "");
  return prefix ? `${prefix}_${id}` : id;
}
