import { NextResponse } from "next/server";

import {
  chatRequestSchema,
  encodeEvent,
  MAX_CHAT_BODY_BYTES,
  type ChatEvent,
} from "@/convex/lib/assistant/protocol";
import { chatErrorEvent, runAsk, runAssistant } from "@/lib/ai/chat";
import { assertAiCallAllowed } from "@/lib/data/aiCalls";
import { jsonError, withAuthedWorkspace } from "@/lib/data/http";

export const runtime = "nodejs";
// Tool rounds can take a while; keep the function alive for the stream.
export const maxDuration = 60;

/**
 * Neon cookie-auth assistant chat ("Assistant" and "Ask" tabs). Streams
 * NDJSON `ChatEvent`s, the same protocol the client's `createEventParser`
 * reads for the Convex endpoint. The whole answer is produced before the
 * stream closes, so Vercel can't freeze the function mid-reply.
 */
export async function POST(request: Request) {
  return withAuthedWorkspace(request, async (db, access) => {
    const raw = await request.text();
    if (raw.length > MAX_CHAT_BODY_BYTES) {
      return jsonError("That message is too long.", 413);
    }
    let json: unknown;
    try {
      json = JSON.parse(raw);
    } catch {
      return jsonError("Invalid JSON.", 400);
    }
    const parsed = chatRequestSchema.safeParse(json);
    if (!parsed.success) {
      return jsonError(
        parsed.error.issues[0]?.message ?? "Invalid request.",
        400,
      );
    }

    await assertAiCallAllowed(db, access.userId, { orgId: access.orgId });

    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = async (event: ChatEvent) => {
          controller.enqueue(encoder.encode(encodeEvent(event)));
        };
        try {
          if (parsed.data.mode === "ask") {
            await runAsk(db, access, parsed.data, send);
          } else {
            await runAssistant(db, access, parsed.data, send);
          }
        } catch (error) {
          console.error(
            "AI chat failed",
            error instanceof Error ? error.message : error,
          );
          await send(chatErrorEvent(error)).catch(() => undefined);
        } finally {
          await send({ type: "done" }).catch(() => undefined);
          controller.close();
        }
      },
    });

    return new NextResponse(stream, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Content-Type-Options": "nosniff",
      },
    });
  });
}
