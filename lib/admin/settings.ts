import {
  AI_GENERATIONS_PER_MINUTE,
  RATE_WINDOW_MS,
} from "@/convex/lib/rateLimit";

/**
 * Read-only AI rate-limit defaults shown on the admin Settings stub.
 * Per-user overrides are not implemented yet.
 */
export function getAdminAiRateLimitDefaults() {
  return {
    generationsPerMinute: AI_GENERATIONS_PER_MINUTE,
    windowMs: RATE_WINDOW_MS,
    scope: "per-user" as const,
    note: "Per-user overrides are not configured yet. These are the current global defaults.",
  };
}
