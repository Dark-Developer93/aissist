import { jsonOk } from "@/lib/data/http";
import { withAdminDb } from "@/lib/admin/http";
import { getOverviewMetrics } from "@/lib/admin/overview";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withAdminDb(request, async (db) => {
    const overview = await getOverviewMetrics(db);
    return jsonOk(overview);
  });
}
