import { isAiFeature } from "@/lib/admin/features";
import { withAdminDb } from "@/lib/admin/http";
import {
  getAdminActivityStats,
  listAdminAiActivity,
  listTopAiUsers,
} from "@/lib/admin/activity";
import type { AdminAiCallStatus } from "@/lib/admin/stats";
import { jsonOk } from "@/lib/data/http";

export const dynamic = "force-dynamic";

function parseStatus(value: string | null): AdminAiCallStatus | undefined {
  if (value === "success" || value === "rate_limited" || value === "error") {
    return value;
  }
  return undefined;
}

export async function GET(request: Request) {
  return withAdminDb(request, async (db, _admin, req) => {
    const url = new URL(req.url);
    const userId = url.searchParams.get("userId") ?? undefined;
    const featureParam = url.searchParams.get("feature");
    const feature =
      featureParam && isAiFeature(featureParam) ? featureParam : undefined;
    const status = parseStatus(url.searchParams.get("status"));
    const limit = Number(url.searchParams.get("limit") ?? "50");
    const offset = Number(url.searchParams.get("offset") ?? "0");
    const include = url.searchParams.get("include") ?? "calls,stats,topUsers";

    const payload: Record<string, unknown> = {};
    if (include.includes("calls")) {
      payload.activity = await listAdminAiActivity(db, {
        userId,
        feature,
        status,
        limit,
        offset,
      });
    }
    if (include.includes("stats")) {
      payload.stats = await getAdminActivityStats(db, { userId });
    }
    if (include.includes("topUsers")) {
      payload.topUsers = await listTopAiUsers(db);
    }
    return jsonOk(payload);
  });
}
