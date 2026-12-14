import { requireUser } from "@/lib/require-user";
import { assertRuntimeDatabase, getDb } from "@/db/client";
import { AccessDeniedError, requireAccess } from "@/lib/data/access";
import { jsonError, jsonOk } from "@/lib/data/http";
import { UnauthorizedError } from "@/lib/auth-errors";
import { deleteOrg, getOrgForMember, leaveOrg } from "@/lib/orgs/orgs";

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
    await requireAccess(db, user.id, params.orgId);
    const org = await getOrgForMember(db, user.id, params.orgId);
    if (!org) return jsonError("Not found", 404);
    return jsonOk({ org });
  });
}

export async function DELETE(request: Request, { params }: Params) {
  return withOrgActor(async (db, user) => {
    const { searchParams } = new URL(request.url);
    if (searchParams.get("leave") === "1") {
      await leaveOrg(db, user, params.orgId);
      return jsonOk({ ok: true });
    }
    await deleteOrg(db, user, params.orgId);
    return jsonOk({ ok: true });
  });
}
