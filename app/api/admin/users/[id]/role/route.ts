import { withAdminDb } from "@/lib/admin/http";
import { parseAppRole } from "@/lib/admin/roles";
import { setUserRole } from "@/lib/admin/users";
import { jsonError, jsonOk, readJsonBody } from "@/lib/data/http";

export const dynamic = "force-dynamic";

type Ctx = { params: { id: string } };

export async function POST(request: Request, context: Ctx) {
  const { id } = context.params;
  return withAdminDb(request, async (db, admin, req) => {
    const body = await readJsonBody<{ role?: string }>(req);
    const role = parseAppRole(body.role);
    if (!role) return jsonError("role must be 'user' or 'admin'", 400);
    const result = await setUserRole(db, {
      actorUserId: admin.id,
      actorEmail: admin.email,
      targetUserId: id,
      role,
    });
    return jsonOk(result);
  });
}
