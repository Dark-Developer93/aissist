export const AI_FEATURES = [
  "assistant",
  "ask",
  "capture",
  "search",
  "suggest_tasks",
  "suggest_subtasks",
  "embedding",
  "quick_add",
  "plan_day",
  "duplicates",
  "suggest_meta",
  "weekly_review",
] as const;

export type AiFeature = (typeof AI_FEATURES)[number];

export const FEATURE_LABELS: Record<AiFeature, string> = {
  assistant: "Assistant",
  ask: "Ask your tasks",
  capture: "Voice & photo",
  search: "Search",
  suggest_tasks: "Suggest tasks",
  suggest_subtasks: "Suggest sub-tasks",
  embedding: "Indexing",
  quick_add: "Quick add",
  plan_day: "Plan my day",
  duplicates: "Duplicate check",
  suggest_meta: "Suggest fields",
  weekly_review: "Weekly review",
};

export function isAiFeature(value: string): value is AiFeature {
  return (AI_FEATURES as readonly string[]).includes(value);
}
