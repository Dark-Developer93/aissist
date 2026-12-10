import { withAdminDb } from "@/lib/admin/http";
import { banUser } from "@/lib/admin/users";
import { jsonOk, readJsonBody } from "@/lib/data/http";

export const dynamic = "force-dynamic";

type Ctx = { params: { id: string } };

export async function POST(request: Request, context: Ctx) {
  const { id } = context.params;
  return withAdminDb(request, async (db, admin, req) => {
    const body = await readJsonBody<{ reason?: string; expiresAt?: string }>(
      req,
    );
    const result = await banUser(db, {
      actorUserId: admin.id,
      actorEmail: admin.email,
      targetUserId: id,
      reason: body.reason ?? "",
      expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
    });
    return jsonOk(result);
  });
}
