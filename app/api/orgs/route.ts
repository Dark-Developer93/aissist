import { requireUser } from "@/lib/require-user";
import { assertRuntimeDatabase, getDb } from "@/db/client";
import { AccessDeniedError } from "@/lib/data/access";
import { jsonError, jsonOk, readJsonBody } from "@/lib/data/http";
import { UnauthorizedError } from "@/lib/auth-errors";
import { createOrg, listOrgsForUser } from "@/lib/orgs/orgs";

export const runtime = "nodejs";

async function withOrgDb(
  handler: (
    db: ReturnType<typeof getDb>,
    user: { id: string; email: string; name: string },
  ) => Promise<Response>,
): Promise<Response> {
  try {
    assertRuntimeDatabase();
    const user = await requireUser();
    const db = getDb();
    return await handler(db, {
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

export async function GET() {
  return withOrgDb(async (db, user) => {
    return jsonOk({ orgs: await listOrgsForUser(db, user.id) });
  });
}

export async function POST(request: Request) {
  return withOrgDb(async (db, user) => {
    const body = await readJsonBody<{ name?: string }>(request);
    const org = await createOrg(db, user, body.name ?? "");
    return jsonOk({ org }, { status: 201 });
  });
}
