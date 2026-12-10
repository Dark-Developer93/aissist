import type { QueryCtx } from "./_generated/server";
import { query } from "./_generated/server";
import { handleUserId } from "./auth";
import { isAdminEmail } from "./lib/admin";

/**
 * True when the signed-in user is an admin, based on the email stored for
 * their account in the users table (not on anything the client sends).
 */
export async function viewerIsAdminUser(ctx: QueryCtx): Promise<boolean> {
  const userId = await handleUserId(ctx);
  if (!userId) return false;
  const user = await ctx.db.get(userId);
  return isAdminEmail(user?.email);
}

/** Used by the UI to hide admin-only navigation and pages. */
export const viewerIsAdmin = query({
  args: {},
  handler: (ctx) => viewerIsAdminUser(ctx),
});
