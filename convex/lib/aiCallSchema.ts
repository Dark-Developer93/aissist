import { v, type Infer } from "convex/values";

// Validators for the aiCalls table. Kept free of runtime imports so
// convex/schema.ts doesn't pull the Gemini SDK into the schema bundle.

export const aiFeatureValidator = v.union(
  v.literal("assistant"),
  v.literal("ask"),
  v.literal("capture"),
  v.literal("search"),
  v.literal("suggest_tasks"),
  v.literal("suggest_subtasks"),
  v.literal("embedding"),
  v.literal("quick_add"),
  v.literal("plan_day"),
  v.literal("duplicates"),
  v.literal("suggest_meta"),
  v.literal("weekly_review"),
);
export type AiFeature = Infer<typeof aiFeatureValidator>;

export const aiCallStatusValidator = v.union(
  v.literal("success"),
  v.literal("rate_limited"),
  v.literal("error"),
);
export type AiCallStatus = Infer<typeof aiCallStatusValidator>;

/**
 * Fields of the `aiCalls` table. Deliberately metadata only: the feature,
 * model, retries/fallback, latency, token counts and outcome. No prompt,
 * task text or model output is ever written here.
 */
export const aiCallFields = {
  userId: v.id("users"),
  feature: aiFeatureValidator,
  operation: v.union(v.literal("generate"), v.literal("embed")),
  model: v.string(),
  status: aiCallStatusValidator,
  /** Short machine-readable reason, e.g. "http_503" or "timeout". */
  errorCode: v.optional(v.string()),
  /** Requests sent for this call, retries and fallback included. */
  attempts: v.number(),
  fallbackUsed: v.boolean(),
  latencyMs: v.number(),
  inputTokens: v.optional(v.number()),
  outputTokens: v.optional(v.number()),
};

export const aiCallRecordValidator = v.object(aiCallFields);
export type AiCallRecord = Infer<typeof aiCallRecordValidator>;
