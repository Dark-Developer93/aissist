import { EMBEDDING_MODEL } from "@/convex/lib/gemini";
import {
  withAuthedWorkspace,
  jsonOk,
  jsonError,
  readJsonBody,
} from "@/lib/data/http";
import { assertAiCallAllowed } from "@/lib/data/aiCalls";
import { searchTasksByEmbedding } from "@/lib/data/search";
import { trackedEmbed } from "@/lib/ai/tracking";
import { suggestMetaFromSimilar } from "@/convex/lib/smart/suggestMeta";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return withAuthedWorkspace(request, async (db, access) => {
    const body = await readJsonBody<{ title?: string }>(request);
    const title = body.title?.trim() ?? "";
    if (!title) return jsonError("title is required", 400);

    await assertAiCallAllowed(db, access.userId, {
      model: EMBEDDING_MODEL,
      orgId: access.orgId,
    });
    const embedding = await trackedEmbed(
      db,
      { userId: access.userId, feature: "suggest_meta", orgId: access.orgId },
      title,
    );
    const similar = await searchTasksByEmbedding(db, access, embedding);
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
