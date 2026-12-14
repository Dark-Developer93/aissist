import { withAdminDb } from "@/lib/admin/http";
import { getAdminMonthlyUsage } from "@/lib/admin/usage";
import { jsonOk } from "@/lib/data/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withAdminDb(request, async (db, _admin, req) => {
    const month = new URL(req.url).searchParams.get("month") ?? undefined;
    const usage = await getAdminMonthlyUsage(db, { month });
    return jsonOk(usage);
  });
}
