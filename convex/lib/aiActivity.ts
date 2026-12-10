import type { Id } from "../_generated/dataModel";
import {
  GeminiCallError,
  type GeminiCallMeta,
  geminiStatusOf,
  isRateLimitError,
} from "./gemini";
import type { AiCallRecord, AiCallStatus, AiFeature } from "./aiCallSchema";

/** Maps a failed call to the status and error code stored in the log. */
export function classifyAiError(error: unknown): {
  status: Exclude<AiCallStatus, "success">;
  errorCode: string;
} {
  if (isRateLimitError(error)) {
    return { status: "rate_limited", errorCode: "http_429" };
  }
  const status = geminiStatusOf(error);
  if (status !== undefined) {
    return { status: "error", errorCode: `http_${status}` };
  }
  const inner = error instanceof GeminiCallError ? error.original : error;
  const name = inner instanceof Error ? inner.name : "";
  if (name === "GeminiResponseError") {
    return { status: "error", errorCode: "invalid_response" };
  }
  if (name === "AbortError" || name === "TimeoutError") {
    return { status: "error", errorCode: "timeout" };
  }
  return { status: "error", errorCode: "unknown" };
}

export interface CallContext {
  userId: Id<"users">;
  feature: AiFeature;
  operation: "generate" | "embed";
}

export type CallOutcome =
  | { ok: true; meta: GeminiCallMeta }
  | { ok: false; error: unknown; defaultModel: string };

/** Builds the log row for a finished call (success or failure). */
export function buildAiCallRecord(
  context: CallContext,
  startedAt: number,
  outcome: CallOutcome,
  now: number = Date.now(),
): AiCallRecord {
  const latencyMs = Math.max(0, Math.round(now - startedAt));
  if (outcome.ok) {
    return {
      ...context,
      model: outcome.meta.model,
      status: "success",
      attempts: outcome.meta.attempts,
      fallbackUsed: outcome.meta.fallbackUsed,
      latencyMs,
      inputTokens: outcome.meta.inputTokens,
      outputTokens: outcome.meta.outputTokens,
    };
  }
  const meta =
    outcome.error instanceof GeminiCallError ? outcome.error.meta : undefined;
  const { status, errorCode } = classifyAiError(outcome.error);
  return {
    ...context,
    model: meta?.model ?? outcome.defaultModel,
    status,
    errorCode,
    attempts: meta?.attempts ?? 1,
    fallbackUsed: meta?.fallbackUsed ?? false,
    latencyMs,
  };
}
