import { withAdminDb } from "@/lib/admin/http";
import { isUserPlan } from "@/lib/ai/plans";
import { setUserPlan } from "@/lib/admin/users";
import { jsonError, jsonOk, readJsonBody } from "@/lib/data/http";

export const dynamic = "force-dynamic";

type Ctx = { params: { id: string } };

export async function POST(request: Request, context: Ctx) {
  const { id } = context.params;
  return withAdminDb(request, async (db, admin, req) => {
    const body = await readJsonBody<{ plan?: string }>(req);
    if (!isUserPlan(body.plan)) {
      return jsonError("plan must be free, pro, team, or business", 400);
    }
    const result = await setUserPlan(db, {
      actorUserId: admin.id,
      actorEmail: admin.email,
      targetUserId: id,
      plan: body.plan,
    });
    return jsonOk(result);
  });
}
