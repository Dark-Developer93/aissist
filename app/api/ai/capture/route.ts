import { assertAiCallAllowed } from "@/lib/data/aiCalls";
import { withAuthedWorkspace, jsonError } from "@/lib/data/http";

export const runtime = "nodejs";

/**
 * Neon cookie-auth entry for voice/photo capture.
 * Multimodal Convex HTTP port is still pending; return a clear error so the
 * UI can show a friendly message without a Convex token.
 * Quota/rate-limit are checked first so out-of-credits users get a clear
 * 402/429 via `withAuthedWorkspace` rather than the "not enabled" stub.
 */
export async function POST(request: Request) {
  return withAuthedWorkspace(request, async (db, access) => {
    await assertAiCallAllowed(db, access.userId, { orgId: access.orgId });
    return jsonError(
      "Voice & photo capture on Neon is not enabled yet. Create tasks manually or use the Convex backend.",
      503,
    );
  });
}
