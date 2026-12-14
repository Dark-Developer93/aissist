import { EMBEDDING_MODEL } from "@/convex/lib/gemini";
import { withAuthedDb, jsonOk, jsonError, readJsonBody } from "@/lib/data/http";
import { assertAiCallAllowed } from "@/lib/data/aiCalls";
import { searchTasksByEmbedding } from "@/lib/data/search";
import { trackedEmbed } from "@/lib/ai/tracking";
import { suggestMetaFromSimilar } from "@/convex/lib/smart/suggestMeta";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return withAuthedDb(request, async (db, userId) => {
    const body = await readJsonBody<{ title?: string }>(request);
    const title = body.title?.trim() ?? "";
    if (!title) return jsonError("title is required", 400);

    await assertAiCallAllowed(db, userId, { model: EMBEDDING_MODEL });
    const embedding = await trackedEmbed(
      db,
      { userId, feature: "suggest_meta" },
      title,
    );
    const similar = await searchTasksByEmbedding(db, userId, embedding);
    const suggestion = suggestMetaFromSimilar(
      similar.map((t, index) => ({
        id: t._id,
        score: Math.max(0.5, 0.95 - index * 0.03),
        projectId: t.projectId,
        labelId: t.labelId,
        priority: t.priority,
        isCompleted: t.isCompleted,
      })),
    );
    return jsonOk(suggestion);
  });
}
