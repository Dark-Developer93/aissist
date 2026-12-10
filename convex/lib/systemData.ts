import { QueryCtx } from "../_generated/server";

// Names of the shared "system" rows (userId: null, type: "system") that every
// user sees. They are looked up by name instead of by hardcoded document ids,
// so recreating the data (new deployment, re-seeding, etc.) can't silently
// break task creation.
export const DEFAULT_PROJECT_NAME = "Get Started";
export const DEFAULT_LABEL_NAME = "Get Started";
// AI-suggested tasks are filed under the default system label, as before.
export const AI_LABEL_NAME = DEFAULT_LABEL_NAME;

export async function findSystemProject(ctx: QueryCtx, name: string) {
  return ctx.db
    .query("projects")
    .filter((q) =>
      q.and(q.eq(q.field("type"), "system"), q.eq(q.field("name"), name)),
    )
    .first();
}

export async function findSystemLabel(ctx: QueryCtx, name: string) {
  return ctx.db
    .query("labels")
    .filter((q) =>
      q.and(q.eq(q.field("type"), "system"), q.eq(q.field("name"), name)),
    )
    .first();
}
