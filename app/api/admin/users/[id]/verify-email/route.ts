import { withAdminDb } from "@/lib/admin/http";
import { verifyUserEmail } from "@/lib/admin/users";
import { jsonOk } from "@/lib/data/http";

export const dynamic = "force-dynamic";

type Ctx = { params: { id: string } };

/** Admin override: mark the user's email verified without sending email. */
export async function POST(request: Request, context: Ctx) {
  const { id } = context.params;
  return withAdminDb(request, async (db, admin) => {
    const result = await verifyUserEmail(db, {
      actorUserId: admin.id,
      actorEmail: admin.email,
      targetUserId: id,
    });
    return jsonOk(result);
  });
}
