import {
  GeminiCallError,
  type GeminiCallMeta,
  geminiStatusOf,
  isRateLimitError,
} from "@/convex/lib/gemini";
import type { AiCallRecord, AiCallStatus, AiFeature } from "@/lib/ai/types";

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

export type CallContext = {
  userId: string;
  orgId?: string | null;
  feature: AiFeature;
  operation: "generate" | "embed";
  turnId?: string;
};

export type CallOutcome =
  | { ok: true; meta: GeminiCallMeta }
  | { ok: false; error: unknown; defaultModel: string };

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
