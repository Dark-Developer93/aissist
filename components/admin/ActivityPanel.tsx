"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";

import {
  AI_FEATURES,
  FEATURE_LABELS,
  type AiFeature,
} from "@/lib/admin/features";
import { formatUsdFromMicro } from "@/lib/admin/stats";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/admin/StatCard";
import { useAdminFetch } from "@/components/admin/useAdminFetch";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type ActivityResponse = {
  activity: {
    calls: Array<{
      id: string;
      feature: AiFeature;
      model: string;
      status: "success" | "rate_limited" | "error";
      latencyMs: number;
      inputTokens?: number | null;
      outputTokens?: number | null;
      costMicroUsd?: number | null;
      costUsd: string;
      createdAt: string;
      user: { userId: string; email: string; name?: string };
    }>;
    total: number;
    limit: number;
    offset: number;
  };
  stats: {
    windowDays: number;
    users: number;
    overall: {
      count: number;
      errorRate: number;
      p50LatencyMs: number | null;
      p95LatencyMs: number | null;
      totalTokens: number;
      totalCostMicroUsd: number;
    };
  };
  topUsers: Array<{
    userId: string;
    email: string;
    name?: string;
    requests: number;
    tokens: number;
    costUsd: string;
  }>;
};

const STATUS_STYLES = {
  success:
    "bg-emerald-50 text-emerald-800 border-emerald-200 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300",
  rate_limited:
    "bg-amber-50 text-amber-900 border-amber-200 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200",
  error:
    "bg-red-50 text-red-800 border-red-200 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300",
} as const;

export function ActivityPanel({
  initialData,
}: {
  initialData?: ActivityResponse | null;
} = {}) {
  const [feature, setFeature] = useState<string>("all");
  const [status, setStatus] = useState<string>("all");
  const [offset, setOffset] = useState(0);
  const limit = 25;

  const url = useMemo(() => {
    if (initialData) return null;
    const params = new URLSearchParams({
      limit: String(limit),
      offset: String(offset),
      include: "calls,stats,topUsers",
    });
    if (feature !== "all") params.set("feature", feature);
    if (status !== "all") params.set("status", status);
    return `/api/admin/activity?${params.toString()}`;
  }, [feature, status, offset, initialData]);

  const { data, error, loading } = useAdminFetch<ActivityResponse>(url);
  const payload = initialData ?? data;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin"
        title="AI activity"
        description="Paginated Gemini call log with cost and latency. Only metadata is stored — never prompts or task text."
      />

      <div className="flex flex-wrap gap-3">
        <div className="w-44">
          <Select
            value={feature}
            onValueChange={(value) => {
              setFeature(value);
              setOffset(0);
            }}
          >
            <SelectTrigger aria-label="Filter by feature">
              <SelectValue placeholder="Feature" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All features</SelectItem>
              {AI_FEATURES.map((item) => (
                <SelectItem key={item} value={item}>
                  {FEATURE_LABELS[item]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="w-40">
          <Select
            value={status}
            onValueChange={(value) => {
              setStatus(value);
              setOffset(0);
            }}
          >
            <SelectTrigger aria-label="Filter by status">
              <SelectValue placeholder="Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              <SelectItem value="success">Success</SelectItem>
              <SelectItem value="rate_limited">Rate limited</SelectItem>
              <SelectItem value="error">Error</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {loading && !payload ? (
        <p className="text-sm text-brand-muted">Loading activity…</p>
      ) : null}
      {error && !payload ? (
        <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
      ) : null}

      {payload ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Calls (30d)"
              value={String(payload.stats.overall.count)}
            />
            <StatCard
              label="Tokens"
              value={payload.stats.overall.totalTokens.toLocaleString()}
            />
            <StatCard
              label="Est. cost"
              value={formatUsdFromMicro(
                payload.stats.overall.totalCostMicroUsd,
              )}
            />
            <StatCard
              label="Error rate"
              value={`${Math.round(payload.stats.overall.errorRate * 1000) / 10}%`}
              tone={payload.stats.overall.errorRate > 0.05 ? "warn" : "default"}
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-[1fr_240px]">
            <div className="overflow-x-auto rounded-xl border border-brand-ink/10 bg-brand-paper shadow-sm">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-brand-ink/10 text-xs uppercase tracking-wide text-brand-muted">
                  <tr>
                    <th className="px-3 py-2 font-medium">Time</th>
                    <th className="px-3 py-2 font-medium">User</th>
                    <th className="px-3 py-2 font-medium">Feature</th>
                    <th className="px-3 py-2 font-medium">Model</th>
                    <th className="px-3 py-2 font-medium">Tokens</th>
                    <th className="px-3 py-2 font-medium">Cost</th>
                    <th className="px-3 py-2 font-medium">Latency</th>
                    <th className="px-3 py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {payload.activity.calls.map((call) => (
                    <tr
                      key={call.id}
                      className="border-b border-brand-ink/5 last:border-0"
                    >
                      <td className="whitespace-nowrap px-3 py-2 text-xs text-brand-muted">
                        {new Date(call.createdAt).toLocaleString()}
                      </td>
                      <td className="max-w-[10rem] truncate px-3 py-2">
                        {call.user.email}
                      </td>
                      <td className="px-3 py-2">
                        {FEATURE_LABELS[call.feature] ?? call.feature}
                      </td>
                      <td className="px-3 py-2 font-mono text-xs">
                        {call.model}
                      </td>
                      <td className="px-3 py-2 tabular-nums">
                        {(call.inputTokens ?? 0) + (call.outputTokens ?? 0)}
                      </td>
                      <td className="px-3 py-2 tabular-nums">{call.costUsd}</td>
                      <td className="px-3 py-2 tabular-nums">
                        {call.latencyMs} ms
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={clsx(
                            "rounded border px-1.5 py-0.5 text-[11px] font-medium",
                            STATUS_STYLES[call.status],
                          )}
                        >
                          {call.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {payload.activity.calls.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="px-3 py-8 text-center text-brand-muted"
                      >
                        No AI calls match these filters.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
              <div className="flex items-center justify-between border-t border-brand-ink/10 px-3 py-2">
                <p className="text-xs text-brand-muted">
                  {payload.activity.total} total
                </p>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={offset === 0 || Boolean(initialData)}
                    onClick={() => setOffset(Math.max(0, offset - limit))}
                  >
                    Previous
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={
                      Boolean(initialData) ||
                      offset + limit >= payload.activity.total
                    }
                    onClick={() => setOffset(offset + limit)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            </div>

            <div className="rounded-xl border border-brand-ink/10 bg-brand-paper p-4 shadow-sm">
              <h2 className="font-display text-sm font-semibold text-brand-ink">
                Top users by AI cost
              </h2>
              <ul className="mt-3 space-y-3">
                {payload.topUsers.map((entry) => (
                  <li key={entry.userId} className="text-sm">
                    <p className="truncate font-medium text-brand-ink">
                      {entry.email}
                    </p>
                    <p className="text-xs text-brand-muted">
                      {entry.requests} calls · {entry.tokens.toLocaleString()}{" "}
                      tokens · {entry.costUsd}
                    </p>
                  </li>
                ))}
                {payload.topUsers.length === 0 ? (
                  <li className="text-xs text-brand-muted">No usage yet.</li>
                ) : null}
              </ul>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
