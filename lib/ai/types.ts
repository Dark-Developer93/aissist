export type AiFeature =
  | "assistant"
  | "ask"
  | "capture"
  | "search"
  | "suggest_tasks"
  | "suggest_subtasks"
  | "embedding"
  | "quick_add"
  | "plan_day"
  | "duplicates"
  | "suggest_meta"
  | "weekly_review";

export type AiCallStatus = "success" | "rate_limited" | "error";

export type AiCallRecord = {
  userId: string;
  /** When set, credits draw from the org pool instead of personal quota. */
  orgId?: string | null;
  feature: AiFeature;
  operation: "generate" | "embed";
  model: string;
  status: AiCallStatus;
  errorCode?: string;
  attempts: number;
  fallbackUsed: boolean;
  latencyMs: number;
  inputTokens?: number;
  outputTokens?: number;
  costMicroUsd?: number;
  credits?: number;
  /** Shared by every call made for one user request; see `ai_calls.turn_id`. */
  turnId?: string;
};
