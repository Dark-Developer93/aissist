import { NextResponse } from "next/server";

import { assertAiCallAllowed } from "@/lib/data/aiCalls";
import { withAuthedWorkspace } from "@/lib/data/http";

export const runtime = "nodejs";

/**
 * Neon cookie-auth entry for assistant chat streaming.
 * Full tool-calling port from Convex HTTP is still pending; clients get a
 * clear SSE error instead of hanging on a missing Convex JWT.
 * Quota/rate-limit are checked first so out-of-credits users get a clear
 * 402/429 via `withAuthedWorkspace` rather than the "not enabled" stub.
 */
export async function POST(request: Request) {
  return withAuthedWorkspace(request, async (db, access) => {
    await assertAiCallAllowed(db, access.userId, { orgId: access.orgId });
    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      start(controller) {
        const payload = JSON.stringify({
          type: "error",
          code: "unavailable",
          message:
            "Assistant chat streaming on Neon is not enabled yet. Use Plan my day / Quick add, or switch back to the Convex backend.",
        });
        controller.enqueue(encoder.encode(`data: ${payload}\n\n`));
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify({ type: "done" })}\n\n`),
        );
        controller.close();
      },
    });
    return new NextResponse(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
      },
    });
  });
}
