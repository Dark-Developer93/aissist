import { withAuthedDb, jsonOk, readJsonBody } from "@/lib/data/http";
import { assertNotRateLimited } from "@/lib/data/aiCalls";
import { searchTasksByEmbedding } from "@/lib/data/search";
import { trackedEmbed } from "@/lib/ai/tracking";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return withAuthedDb(request, async (db, userId) => {
    const body = await readJsonBody<{ query?: string }>(request);
    const query = body.query?.trim() ?? "";
    if (!query) return jsonOk([]);

    await assertNotRateLimited(db, userId);
    const embedding = await trackedEmbed(
      db,
      { userId, feature: "search" },
      query,
    );
    return jsonOk(await searchTasksByEmbedding(db, userId, embedding));
  });
}
