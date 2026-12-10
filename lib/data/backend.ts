/**
 * Dual-path switch for the Neon migration.
 * Default remains `convex` so production keeps working until cutover.
 * Set `NEXT_PUBLIC_DATA_BACKEND=neon` to exercise the Drizzle + TanStack path.
 */
export type DataBackend = "convex" | "neon";

export function getDataBackend(): DataBackend {
  return process.env.NEXT_PUBLIC_DATA_BACKEND === "neon" ? "neon" : "convex";
}

export function isNeonDataBackend(): boolean {
  return getDataBackend() === "neon";
}
