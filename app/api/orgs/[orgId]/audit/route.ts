import { requireUser } from "@/lib/require-user";
import { assertRuntimeDatabase, getDb } from "@/db/client";
import { AccessDeniedError, requireAccess } from "@/lib/data/access";
import { jsonError, jsonOk } from "@/lib/data/http";
import { UnauthorizedError } from "@/lib/auth-errors";
import { listOrgAudit } from "@/lib/orgs/orgs";

export const runtime = "nodejs";

type Params = { params: { orgId: string } };

export async function GET(request: Request, { params }: Params) {
  try {
    assertRuntimeDatabase();
    const user = await requireUser();
    const db = getDb();
    const access = await requireAccess(db, user.id, params.orgId);
    const { searchParams } = new URL(request.url);
    const limit = Number(searchParams.get("limit") ?? "50");
    const rows = await listOrgAudit(db, access, limit);
    return jsonOk({
      entries: rows.map((row) => ({
        id: row.id,
        action: row.action,
        actorEmail: row.actorEmail,
        target: row.target,
        metadata: row.metadata ? JSON.parse(row.metadata) : null,
        createdAt: row.createdAt.toISOString(),
      })),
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
