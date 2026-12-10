import type { AiCallStatus } from "./aiCallSchema";

export interface StatsInput {
  latencyMs: number;
  status: AiCallStatus;
  fallbackUsed: boolean;
  attempts: number;
  inputTokens?: number;
  outputTokens?: number;
}

export interface AiCallStats {
  count: number;
  p50LatencyMs: number | null;
  p95LatencyMs: number | null;
  /** Share of calls (0..1) answered by the fallback model. */
  fallbackRate: number;
  /** Share of calls (0..1) that needed at least one retry. */
  retryRate: number;
  /** Share of calls (0..1) that failed, rate limits included. */
  errorRate: number;
  rateLimitedCount: number;
  totalTokens: number;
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

export function computeAiCallStats(rows: StatsInput[]): AiCallStats {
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
  };
}
