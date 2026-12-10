import {
  listAiCallsForAdmin,
  requireAdmin,
  statsAiCallsForAdmin,
} from "@/lib/data/admin";
import { withAuthedDb, jsonOk, jsonError } from "@/lib/data/http";

export const runtime = "nodejs";

export async function GET(request: Request) {
  return withAuthedDb(request, async (db) => {
    try {
      await requireAdmin();
    } catch {
      return jsonError("Admin only", 403);
    }

    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("userId") ?? undefined;
    const limitRaw = searchParams.get("limit");
    const limit =
      limitRaw === null || limitRaw === "" ? undefined : Number(limitRaw);

    if (searchParams.get("stats") === "1") {
      return jsonOk(await statsAiCallsForAdmin(db, { userId }));
    }

    return jsonOk(await listAiCallsForAdmin(db, { limit, userId }));
  });
}
