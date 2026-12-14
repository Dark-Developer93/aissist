import { EMBEDDING_MODEL } from "@/convex/lib/gemini";
import { withAuthedWorkspace, jsonOk, readJsonBody } from "@/lib/data/http";
import { assertAiCallAllowed } from "@/lib/data/aiCalls";
import { searchTasksByEmbedding } from "@/lib/data/search";
import { trackedEmbed } from "@/lib/ai/tracking";
import {
  duplicateSeverity,
  filterDuplicateHits,
} from "@/convex/lib/smart/duplicates";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return withAuthedWorkspace(request, async (db, access) => {
    const body = await readJsonBody<{ title?: string }>(request);
    const title = body.title?.trim() ?? "";
    if (!title) return jsonOk({ severity: "none" as const, hits: [] });

    await assertAiCallAllowed(db, access.userId, {
      model: EMBEDDING_MODEL,
      orgId: access.orgId,
    });
    const embedding = await trackedEmbed(
      db,
      { userId: access.userId, feature: "duplicates", orgId: access.orgId },
      title,
    );
    const todos = await searchTasksByEmbedding(db, access, embedding);
    // Rank approximates cosine scores so severity helpers still work.
    const ranked = todos.map((t, index) => ({
      id: t._id,
      title: t.taskName,
      score: Math.max(0.5, 0.95 - index * 0.03),
      isCompleted: t.isCompleted,
    }));
    const filtered = filterDuplicateHits(ranked);
    const top = filtered[0];
    return jsonOk({
      severity: top ? duplicateSeverity(top.score) : ("none" as const),
      hits: filtered,
    });
  });
}
