import { requireUser } from "@/lib/require-user";
import { assertRuntimeDatabase, getDb } from "@/db/client";
import { AccessDeniedError } from "@/lib/data/access";
import { jsonError, jsonOk } from "@/lib/data/http";
import { UnauthorizedError } from "@/lib/auth-errors";
import { acceptInvite, getInviteByToken } from "@/lib/orgs/orgs";

export const runtime = "nodejs";

type Params = { params: { token: string } };

/** Public preview of an invite (no auth required for metadata). */
export async function GET(_request: Request, { params }: Params) {
  try {
    assertRuntimeDatabase();
    const db = getDb();
    const invite = await getInviteByToken(db, params.token);
    if (!invite) return jsonError("Invite not found", 404);
    const expired = invite.expiresAt.getTime() < Date.now();
    return jsonOk({
      orgName: invite.orgName,
      orgSlug: invite.orgSlug,
      email: invite.email,
      role: invite.role,
      expiresAt: invite.expiresAt.toISOString(),
      accepted: Boolean(invite.acceptedAt),
      expired,
    });
  } catch (error) {
    console.error(error);
    return jsonError(
      error instanceof Error ? error.message : "Internal server error",
      500,
    );
  }
}

/** Accept invite — requires signed-in user whose email matches. */
export async function POST(_request: Request, { params }: Params) {
  try {
    assertRuntimeDatabase();
    const user = await requireUser();
    const db = getDb();
    const result = await acceptInvite(
      db,
      { id: user.id, email: user.email },
      params.token,
    );
    return jsonOk(result);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return jsonError("Unauthorized", 401);
    }
    if (error instanceof AccessDeniedError) {
      return jsonError(error.message, error.status);
    }
    console.error(error);
    return jsonError(
      error instanceof Error ? error.message : "Internal server error",
      500,
    );
  }
}
