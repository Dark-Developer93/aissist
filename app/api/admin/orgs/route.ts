import { desc, sql } from "drizzle-orm";

import { withAdminDb } from "@/lib/admin/http";
import { orgs } from "@/db/schema";
import { jsonOk } from "@/lib/data/http";

export const dynamic = "force-dynamic";

/** List organizations for the app-admin dashboard. */
export async function GET(request: Request) {
  return withAdminDb(request, async (db) => {
    const rows = await db
      .select({
        id: orgs.id,
        name: orgs.name,
        slug: orgs.slug,
        plan: orgs.plan,
        seats: orgs.seats,
        aiCap: orgs.aiCap,
        createdAt: orgs.createdAt,
        // Qualified names: inside a subquery drizzle prints bare column
        // names, and a bare "id" would resolve to org_members.id.
        memberCount: sql<number>`(
          select count(*)::int from "org_members"
          where "org_members"."org_id" = "orgs"."id"
        )`,
      })
      .from(orgs)
      .orderBy(desc(orgs.createdAt))
      .limit(100);

    return jsonOk({
      orgs: rows.map((row) => ({
        id: row.id,
        name: row.name,
        slug: row.slug,
        plan: row.plan,
        seats: row.seats,
        aiCap: row.aiCap,
        memberCount: row.memberCount,
        createdAt: row.createdAt.toISOString(),
      })),
    });
  });
}
