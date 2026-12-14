import { withAdminDb } from "@/lib/admin/http";
import { isUserPlan } from "@/lib/ai/plans";
import { jsonError, jsonOk, readJsonBody } from "@/lib/data/http";
import { setOrgPlan } from "@/lib/orgs/orgs";
import { AccessDeniedError } from "@/lib/data/access";

export const dynamic = "force-dynamic";

type Ctx = { params: { id: string } };

/** App admin assigns Team/Business (or any) plan + seats to an org. */
export async function POST(request: Request, context: Ctx) {
  const { id } = context.params;
  return withAdminDb(request, async (db, admin, req) => {
    const body = await readJsonBody<{ plan?: string; seats?: number }>(req);
    if (!isUserPlan(body.plan)) {
      return jsonError("plan must be free, pro, team, or business", 400);
    }
    try {
      await setOrgPlan(
        db,
        { id: admin.id, email: admin.email },
        id,
        body.plan,
        body.seats,
      );
      return jsonOk({ ok: true });
    } catch (error) {
      if (error instanceof AccessDeniedError) {
        return jsonError(error.message, error.status);
      }
      throw error;
    }
  });
}
