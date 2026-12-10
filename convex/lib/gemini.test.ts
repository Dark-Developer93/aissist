import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  FALLBACK_GENERATION_MODEL,
  GENERATION_MODEL,
  GeminiCallError,
  streamWithFallback,
} from "./gemini";

// Exercises the real SDK against a mocked fetch: the retry/fallback rules
// for streaming and the SSE parsing the chat endpoint relies on.

function sse(chunks: object[]): Response {
  const body = chunks.map((chunk) => `data: ${JSON.stringify(chunk)}\r\n\r\n`).join("");
  return new Response(body, { status: 200, headers: { "Content-Type": "text/event-stream" } });
}

function apiError(status: number): Response {
  return new Response(JSON.stringify({ error: { code: status, message: "busy", status: "UNAVAILABLE" } }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const textChunk = (text: string) => ({
  candidates: [{ content: { role: "model", parts: [{ text }] } }],
  usageMetadata: { promptTokenCount: 5, candidatesTokenCount: 2 },
});

describe("streamWithFallback", () => {
  const calls: string[] = [];
  beforeEach(() => {
    vi.stubEnv("GEMINI_API_KEY", "test-key");
    calls.length = 0;
    vi.spyOn(Math, "random").mockReturnValue(0);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("falls back to the lite model when the primary keeps returning 503", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        const url = String(input);
        calls.push(url);
        return url.includes(GENERATION_MODEL) && !url.includes(FALLBACK_GENERATION_MODEL)
          ? apiError(503)
          : sse([textChunk("Hel"), textChunk("lo")]);
      }),
    );
    const { chunks, meta } = await streamWithFallback({ contents: "hi" });
    let text = "";
    for await (const chunk of chunks) text += chunk.text ?? "";
    expect(text).toBe("Hello");
    expect(meta).toEqual({ model: FALLBACK_GENERATION_MODEL, attempts: 4, fallbackUsed: true });
    expect(calls.filter((url) => url.includes(":streamGenerateContent"))).toHaveLength(4);
  });

  it("does not retry or fall back on a 400", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL) => {
        calls.push(String(input));
        return apiError(400);
      }),
    );
    const failure = await streamWithFallback({ contents: "hi" }).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(GeminiCallError);
    expect((failure as GeminiCallError).meta).toEqual({ model: GENERATION_MODEL, attempts: 1, fallbackUsed: false });
    expect(calls).toHaveLength(1);
  });
});
