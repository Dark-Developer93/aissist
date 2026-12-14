import { EMBEDDING_MODEL } from "@/convex/lib/gemini";
import { withAuthedDb, jsonOk, readJsonBody } from "@/lib/data/http";
import { assertAiCallAllowed } from "@/lib/data/aiCalls";
import { searchTasksByEmbedding } from "@/lib/data/search";
import { trackedEmbed } from "@/lib/ai/tracking";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return withAuthedDb(request, async (db, userId) => {
    const body = await readJsonBody<{ query?: string }>(request);
    const query = body.query?.trim() ?? "";
    if (!query) return jsonOk([]);

    await assertAiCallAllowed(db, userId, { model: EMBEDDING_MODEL });
    const embedding = await trackedEmbed(
      db,
      { userId, feature: "search" },
      query,
    );
    return jsonOk(await searchTasksByEmbedding(db, userId, embedding));
  });
}
