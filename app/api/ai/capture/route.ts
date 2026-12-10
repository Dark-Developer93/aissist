import { withAuthedDb, jsonError } from "@/lib/data/http";

export const runtime = "nodejs";

/**
 * Neon cookie-auth entry for voice/photo capture.
 * Multimodal Convex HTTP port is still pending; return a clear error so the
 * UI can show a friendly message without a Convex token.
 */
export async function POST(request: Request) {
  return withAuthedDb(request, async () => {
    return jsonError(
      "Voice & photo capture on Neon is not enabled yet. Create tasks manually or use the Convex backend.",
      503,
    );
  });
}
