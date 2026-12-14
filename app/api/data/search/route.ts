import { EMBEDDING_MODEL } from "@/convex/lib/gemini";
import { withAuthedWorkspace, jsonOk, readJsonBody } from "@/lib/data/http";
import { assertAiCallAllowed } from "@/lib/data/aiCalls";
import { searchTasksByEmbedding } from "@/lib/data/search";
import { trackedEmbed } from "@/lib/ai/tracking";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return withAuthedWorkspace(request, async (db, access) => {
    const body = await readJsonBody<{ query?: string }>(request);
    const query = body.query?.trim() ?? "";
    if (!query) return jsonOk([]);

    await assertAiCallAllowed(db, access.userId, {
      model: EMBEDDING_MODEL,
      orgId: access.orgId,
    });
    const embedding = await trackedEmbed(
      db,
      { userId: access.userId, feature: "search", orgId: access.orgId },
      query,
    );
    return jsonOk(await searchTasksByEmbedding(db, access, embedding));
  });
}
