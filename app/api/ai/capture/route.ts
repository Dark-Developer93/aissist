import { assertAiCallAllowed } from "@/lib/data/aiCalls";
import { withAuthedDb, jsonError } from "@/lib/data/http";

export const runtime = "nodejs";

/**
 * Neon cookie-auth entry for voice/photo capture.
 * Multimodal Convex HTTP port is still pending; return a clear error so the
 * UI can show a friendly message without a Convex token.
 * Quota/rate-limit are checked first so out-of-credits users get a clear
 * 402/429 via `withAuthedDb` rather than the "not enabled" stub.
 */
export async function POST(request: Request) {
  return withAuthedDb(request, async (db, userId) => {
    await assertAiCallAllowed(db, userId);
    return jsonError(
      "Voice & photo capture on Neon is not enabled yet. Create tasks manually or use the Convex backend.",
      503,
    );
  });
}
