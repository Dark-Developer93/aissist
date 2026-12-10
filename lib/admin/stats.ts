/**
 * Port of Convex `computeAiCallStats` for the Neon admin dashboard.
 * Kept local so the admin package does not depend on Convex runtime imports
 * beyond types already shared elsewhere.
 */

export type AdminAiCallStatus = "success" | "rate_limited" | "error";

export interface AdminStatsInput {
  latencyMs: number;
  status: AdminAiCallStatus;
  fallbackUsed: boolean;
  attempts: number;
  inputTokens?: number | null;
  outputTokens?: number | null;
  costMicroUsd?: number | null;
}

export interface AdminAiCallStats {
  count: number;
  p50LatencyMs: number | null;
  p95LatencyMs: number | null;
  fallbackRate: number;
  retryRate: number;
  errorRate: number;
  rateLimitedCount: number;
  totalTokens: number;
  totalCostMicroUsd: number;
}

/** Nearest-rank percentile (p in 0..100) of an unsorted list. */
export function percentile(values: number[], p: number): number | null {
  if (values.length === 0) {
    return null;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.ceil((p / 100) * sorted.length);
  const index = Math.min(sorted.length - 1, Math.max(0, rank - 1));
  return sorted[index];
}

export function computeAdminAiCallStats(
  rows: AdminStatsInput[],
): AdminAiCallStats {
  const count = rows.length;
  const share = (n: number) => (count === 0 ? 0 : n / count);
  const latencies = rows.map((row) => row.latencyMs);
  return {
    count,
    p50LatencyMs: percentile(latencies, 50),
    p95LatencyMs: percentile(latencies, 95),
    fallbackRate: share(rows.filter((row) => row.fallbackUsed).length),
    retryRate: share(rows.filter((row) => row.attempts > 1).length),
    errorRate: share(rows.filter((row) => row.status !== "success").length),
    rateLimitedCount: rows.filter((row) => row.status === "rate_limited")
      .length,
    totalTokens: rows.reduce(
      (sum, row) => sum + (row.inputTokens ?? 0) + (row.outputTokens ?? 0),
      0,
    ),
    totalCostMicroUsd: rows.reduce(
      (sum, row) => sum + (row.costMicroUsd ?? 0),
      0,
    ),
  };
}

/** Micro-USD → display dollars string. */
export function formatUsdFromMicro(micro: number): string {
  const dollars = micro / 1_000_000;
  if (dollars === 0) return "$0.00";
  if (dollars < 0.01) return `$${dollars.toFixed(4)}`;
  return `$${dollars.toFixed(2)}`;
}
