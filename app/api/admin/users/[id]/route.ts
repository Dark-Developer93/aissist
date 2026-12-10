import { withAdminDb } from "@/lib/admin/http";
import { deleteUserAccount, getAdminUserDetail } from "@/lib/admin/users";
import { jsonError, jsonOk } from "@/lib/data/http";

export const dynamic = "force-dynamic";

type Ctx = { params: { id: string } };

export async function GET(request: Request, context: Ctx) {
  const { id } = context.params;
  return withAdminDb(request, async (db) => {
    const detail = await getAdminUserDetail(db, id);
    if (!detail) return jsonError("User not found", 404);
    return jsonOk({ user: detail });
  });
}

export async function DELETE(request: Request, context: Ctx) {
  const { id } = context.params;
  return withAdminDb(request, async (db, admin) => {
    const result = await deleteUserAccount(db, {
      actorUserId: admin.id,
      actorEmail: admin.email,
      targetUserId: id,
    });
    return jsonOk(result);
  });
}
