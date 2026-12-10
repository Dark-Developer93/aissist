import type { GenericActionCtx } from "convex/server";

import { internal } from "../_generated/api";
import type { DataModel, Id } from "../_generated/dataModel";
import {
  buildAiCallRecord,
  type CallContext,
  type CallOutcome,
} from "./aiActivity";
import type { AiCallRecord, AiFeature } from "./aiCallSchema";
import {
  EMBEDDING_MODEL,
  GENERATION_MODEL,
  embedWithMeta,
  generateTextWithFallback,
  type GenerateRequest,
  type GeminiCallMeta,
} from "./gemini";
import { isOverLimit, RATE_WINDOW_MS, retryAfterSeconds } from "./rateLimit";

type Ctx = Pick<GenericActionCtx<DataModel>, "runMutation" | "runQuery">;

/** Writes one activity row. Logging must never break the feature itself. */
export async function logAiCall(ctx: Ctx, record: AiCallRecord): Promise<void> {
  try {
    await ctx.runMutation(internal.aiCalls.record, record);
  } catch (error) {
    console.error("Could not write the AI activity log", error);
  }
}

export async function logOutcome(
  ctx: Ctx,
  context: CallContext,
  startedAt: number,
  outcome: CallOutcome,
): Promise<void> {
  await logAiCall(ctx, buildAiCallRecord(context, startedAt, outcome));
}

/** `generateTextWithFallback` plus an activity row (success or failure). */
export async function trackedGenerateText(
  ctx: Ctx,
  who: { userId: Id<"users">; feature: AiFeature },
  request: GenerateRequest,
): Promise<{ text: string; meta: GeminiCallMeta }> {
  const startedAt = Date.now();
  const context: CallContext = { ...who, operation: "generate" };
  try {
    const result = await generateTextWithFallback(request);
    await logOutcome(ctx, context, startedAt, { ok: true, meta: result.meta });
    return result;
  } catch (error) {
    await logOutcome(ctx, context, startedAt, {
      ok: false,
      error,
      defaultModel: GENERATION_MODEL,
    });
    throw error;
  }
}

/** `embedWithMeta` plus an activity row (success or failure). */
export async function trackedEmbed(
  ctx: Ctx,
  who: { userId: Id<"users">; feature: AiFeature },
  text: string,
): Promise<number[]> {
  const startedAt = Date.now();
  const context: CallContext = { ...who, operation: "embed" };
  try {
    const { values, meta } = await embedWithMeta(text);
    await logOutcome(ctx, context, startedAt, { ok: true, meta });
    return values;
  } catch (error) {
    await logOutcome(ctx, context, startedAt, {
      ok: false,
      error,
      defaultModel: EMBEDDING_MODEL,
    });
    throw error;
  }
}

/**
 * Returns how long to wait when the user has used up their per-minute
 * share of Gemini calls (generate + embed), or null when they can go ahead.
 * Used by /ai/chat, /ai/capture, suggest-missing-tasks, search, and smart features.
 */
export async function checkRateLimit(
  ctx: Ctx,
  userId: Id<"users">,
): Promise<{ retryAfterSeconds: number } | null> {
  const now = Date.now();
  const window = await ctx.runQuery(internal.aiCalls.generationWindow, {
    userId,
    sinceMs: now - RATE_WINDOW_MS,
  });
  if (!isOverLimit(window.count) || window.oldest === null) {
    return null;
  }
  return { retryAfterSeconds: retryAfterSeconds(window.oldest, now) };
}

/** Throws when the caller is over the shared 12/min Gemini budget. */
export async function assertNotRateLimited(
  ctx: Ctx,
  userId: Id<"users">,
): Promise<void> {
  const limited = await checkRateLimit(ctx, userId);
  if (limited) {
    throw new Error(
      `You're sending requests faster than the free Gemini tier allows. Try again in ${limited.retryAfterSeconds}s.`,
    );
  }
}
