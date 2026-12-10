import { ApiError } from "@google/genai";
import { describe, expect, it } from "vitest";

import { buildAiCallRecord, classifyAiError } from "./aiActivity";
import { GeminiCallError } from "./gemini";
import { isOverLimit, retryAfterSeconds, shouldRateLimit } from "./rateLimit";

const userId = "users|alice" as never;

describe("activity records", () => {
  it("records metadata only", () => {
    const record = buildAiCallRecord(
      { userId, feature: "assistant", operation: "generate" },
      1000,
      {
        ok: true,
        meta: { model: "m", attempts: 2, fallbackUsed: false, inputTokens: 7 },
      },
      1250,
    );
    expect(record).toEqual({
      userId,
      feature: "assistant",
      operation: "generate",
      model: "m",
      status: "success",
      attempts: 2,
      fallbackUsed: false,
      latencyMs: 250,
      inputTokens: 7,
      outputTokens: undefined,
    });
  });

  it("classifies a final 429 after fallback as rate limited", () => {
    const error = new GeminiCallError(
      new ApiError({ message: "quota", status: 429 }),
      { model: "fallback", attempts: 6, fallbackUsed: true },
    );
    expect(classifyAiError(error)).toEqual({
      status: "rate_limited",
      errorCode: "http_429",
    });
    expect(
      buildAiCallRecord(
        { userId, feature: "ask", operation: "generate" },
        0,
        {
          ok: false,
          error,
          defaultModel: "primary",
        },
        10,
      ),
    ).toMatchObject({
      model: "fallback",
      attempts: 6,
      fallbackUsed: true,
      status: "rate_limited",
    });
  });

  it("labels other failures", () => {
    expect(
      classifyAiError(new ApiError({ message: "x", status: 503 })),
    ).toEqual({ status: "error", errorCode: "http_503" });
    expect(classifyAiError(new Error("boom"))).toEqual({
      status: "error",
      errorCode: "unknown",
    });
  });
});

describe("rate limit", () => {
  it("waits until the oldest call leaves the window", () => {
    expect(isOverLimit(11)).toBe(false);
    expect(isOverLimit(12)).toBe(true);
    expect(retryAfterSeconds(10_000, 40_000)).toBe(30);
    expect(retryAfterSeconds(0, 70_000)).toBe(1);
  });

  it("blocks only when the shared window is full and has an oldest call", () => {
    // Suggest/search share this gate with /ai/chat and /ai/capture.
    expect(shouldRateLimit(12, 1_000)).toBe(true);
    expect(shouldRateLimit(11, 1_000)).toBe(false);
    expect(shouldRateLimit(12, null)).toBe(false);
  });
});
