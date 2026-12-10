import { withAdminDb } from "@/lib/admin/http";
import { listAdminUsers } from "@/lib/admin/users";
import { jsonOk } from "@/lib/data/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  return withAdminDb(request, async (db, _admin, req) => {
    const url = new URL(req.url);
    const q = url.searchParams.get("q") ?? undefined;
    const limit = Number(url.searchParams.get("limit") ?? "50");
    const offset = Number(url.searchParams.get("offset") ?? "0");
    const result = await listAdminUsers(db, { q, limit, offset });
    return jsonOk(result);
  });
}
