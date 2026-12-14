import { requireUser } from "@/lib/require-user";
import { assertRuntimeDatabase, getDb } from "@/db/client";
import {
  AccessDeniedError,
  isOrgRole,
  requireAccess,
  type OrgRole,
} from "@/lib/data/access";
import { jsonError, jsonOk, readJsonBody } from "@/lib/data/http";
import { UnauthorizedError } from "@/lib/auth-errors";
import { queueAuthEmail } from "@/lib/email";
import { getAppOrigin } from "@/lib/email/appUrl";
import {
  createInvite,
  listPendingInvites,
  revokeInvite,
} from "@/lib/orgs/orgs";

export const runtime = "nodejs";

type Params = { params: { orgId: string } };

async function withOrgActor(
  handler: (
    db: ReturnType<typeof getDb>,
    user: { id: string; email: string; name: string },
  ) => Promise<Response>,
): Promise<Response> {
  try {
    assertRuntimeDatabase();
    const user = await requireUser();
    return await handler(getDb(), {
      id: user.id,
      email: user.email,
      name: user.name,
    });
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

export async function GET(_request: Request, { params }: Params) {
  return withOrgActor(async (db, user) => {
    const access = await requireAccess(db, user.id, params.orgId);
    return jsonOk({ invites: await listPendingInvites(db, access) });
  });
}

export async function POST(request: Request, { params }: Params) {
  return withOrgActor(async (db, user) => {
    const body = await readJsonBody<{ email?: string; role?: string }>(request);
    const role = (body.role as OrgRole | undefined) ?? "member";
    if (body.role && !isOrgRole(body.role)) {
      return jsonError("Invalid role", 400);
    }
    const access = await requireAccess(db, user.id, params.orgId);
    const { inviteId, token, expiresAt } = await createInvite(
      db,
      user,
      params.orgId,
      body.email ?? "",
      role,
    );

    const url = `${getAppOrigin()}/invite/${token}`;
    queueAuthEmail({
      to: (body.email ?? "").trim().toLowerCase(),
      templateName: "orgInvite",
      variables: {
        url,
        orgName: access.orgName ?? "your organization",
        inviterName: user.name,
        role,
      },
    });

    return jsonOk(
      { inviteId, expiresAt: expiresAt.toISOString() },
      { status: 201 },
    );
  });
}

export async function DELETE(request: Request, { params }: Params) {
  return withOrgActor(async (db, user) => {
    const { searchParams } = new URL(request.url);
    const inviteId = searchParams.get("inviteId");
    if (!inviteId) return jsonError("inviteId is required", 400);
    await revokeInvite(db, user, params.orgId, inviteId);
    return jsonOk({ ok: true });
  });
}
