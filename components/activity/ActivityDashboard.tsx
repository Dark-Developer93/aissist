import {
  Activity,
  AlertTriangle,
  Gauge,
  RefreshCcw,
  Shuffle,
  Timer,
} from "lucide-react";
import clsx from "clsx";

import type { AiCallStats } from "@/convex/lib/aiStats";
import type { AiCallStatus, AiFeature } from "@/convex/lib/aiCallSchema";

export interface ActivityRow {
  _id: string;
  _creationTime: number;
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
}

export interface ActivityStats {
  windowDays: number;
  overall: AiCallStats;
  byFeature: (AiCallStats & { feature: AiFeature })[];
  truncated: boolean;
}

export const FEATURE_LABELS: Record<AiFeature, string> = {
  assistant: "Assistant",
  ask: "Ask your tasks",
  capture: "Voice & photo",
  search: "Search",
  suggest_tasks: "Suggest tasks",
  suggest_subtasks: "Suggest sub-tasks",
  embedding: "Indexing",
};

const pct = (value: number) => `${Math.round(value * 1000) / 10}%`;
const ms = (value: number | null) => {
  if (value === null) return "–";
  return value >= 1000 ? `${(value / 1000).toFixed(1)} s` : `${value} ms`;
};
const time = (value: number) =>
  new Date(value).toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const StatCard = ({
  icon,
  label,
  value,
  hint,
  tone = "default",
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  hint?: string;
  tone?: "default" | "warn";
}) => (
  <div className="rounded-xl border border-brand-ink/10 bg-brand-paper p-4 shadow-sm">
    <div className="flex items-center gap-2 text-xs text-brand-muted">
      {icon}
      {label}
    </div>
    <p
      className={clsx(
        "mt-1 font-display text-2xl font-semibold",
        tone === "warn" ? "text-red-700" : "text-brand-ink",
      )}
    >
      {value}
    </p>
    {hint && <p className="mt-0.5 text-[11px] text-brand-muted">{hint}</p>}
  </div>
);

const STATUS_STYLES: Record<AiCallStatus, string> = {
  success: "bg-emerald-50 text-emerald-800 border-emerald-200",
  rate_limited: "bg-amber-50 text-amber-900 border-amber-200",
  error: "bg-red-50 text-red-800 border-red-200",
};
const STATUS_LABELS: Record<AiCallStatus, string> = {
  success: "OK",
  rate_limited: "Rate limited",
  error: "Error",
};

const ActivityDashboard = ({
  stats,
  rows,
}: {
  stats: ActivityStats | null | undefined;
  rows: ActivityRow[] | undefined;
}) => {
  const overall = stats?.overall;
  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-2xl font-semibold text-brand-ink">
          AI activity
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-brand-muted">
          Every Gemini call made for you: which model answered, retries and
          fallbacks, latency and tokens. Only metadata is stored, never your
          prompts or task text.
        </p>
      </header>

      <section
        aria-label={`Totals for the last ${stats?.windowDays ?? 30} days`}
      >
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          <StatCard
            icon={<Activity aria-hidden className="h-3.5 w-3.5" />}
            label="Calls"
            value={overall ? String(overall.count) : "–"}
            hint={`Last ${stats?.windowDays ?? 30} days${stats?.truncated ? " (latest 2,000)" : ""}`}
          />
          <StatCard
            icon={<Timer aria-hidden className="h-3.5 w-3.5" />}
            label="Latency p50 / p95"
            value={overall ? `${ms(overall.p50LatencyMs)}` : "–"}
            hint={overall ? `p95 ${ms(overall.p95LatencyMs)}` : undefined}
          />
          <StatCard
            icon={<Shuffle aria-hidden className="h-3.5 w-3.5" />}
            label="Fallback rate"
            value={overall ? pct(overall.fallbackRate) : "–"}
            hint="Answered by the backup model"
          />
          <StatCard
            icon={<RefreshCcw aria-hidden className="h-3.5 w-3.5" />}
            label="Retry rate"
            value={overall ? pct(overall.retryRate) : "–"}
            hint="Needed at least one retry"
          />
          <StatCard
            icon={<AlertTriangle aria-hidden className="h-3.5 w-3.5" />}
            label="Error rate"
            value={overall ? pct(overall.errorRate) : "–"}
            hint={
              overall ? `${overall.rateLimitedCount} rate limited` : undefined
            }
            tone={overall && overall.errorRate > 0.2 ? "warn" : "default"}
          />
        </div>
      </section>

      {stats && stats.byFeature.length > 0 && (
        <section aria-labelledby="by-feature">
          <h2
            id="by-feature"
            className="mb-2 flex items-center gap-2 text-sm font-medium text-brand-ink"
          >
            <Gauge aria-hidden className="h-4 w-4 text-brand-accentDark" />
            By feature
          </h2>
          <div className="flex flex-wrap gap-2">
            {stats.byFeature.map((item) => (
              <div
                key={item.feature}
                className="rounded-lg border border-brand-ink/10 bg-brand-paper px-3 py-2 text-xs"
              >
                <span className="font-medium text-brand-ink">
                  {FEATURE_LABELS[item.feature]}
                </span>
                <span className="ml-2 text-brand-muted">
                  {item.count} calls · p50 {ms(item.p50LatencyMs)} ·{" "}
                  {pct(item.errorRate)} errors
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="recent-calls">
        <h2
          id="recent-calls"
          className="mb-2 text-sm font-medium text-brand-ink"
        >
          Recent calls
        </h2>
        {rows === undefined && (
          <p className="text-sm text-brand-muted">Loading…</p>
        )}
        {rows !== undefined && rows.length === 0 && (
          <p className="rounded-xl border border-dashed border-brand-ink/15 p-6 text-sm text-brand-muted">
            No AI calls yet. Open the assistant with the “Ask AI” button to get
            started.
          </p>
        )}
        {rows !== undefined && rows.length > 0 && (
          <>
            <ul className="space-y-2 md:hidden" aria-label="Recent calls">
              {rows.map((row) => (
                <li
                  key={row._id}
                  className="rounded-xl border border-brand-ink/10 bg-brand-paper p-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-brand-ink">
                      {FEATURE_LABELS[row.feature]}
                    </span>
                    <span
                      className={clsx(
                        "rounded-full border px-2 py-0.5",
                        STATUS_STYLES[row.status],
                      )}
                    >
                      {STATUS_LABELS[row.status]}
                    </span>
                  </div>
                  <p className="mt-1 break-all font-mono text-brand-muted">
                    {row.model}
                  </p>
                  <p className="mt-1 text-brand-muted">
                    {time(row._creationTime)} · {ms(row.latencyMs)} ·{" "}
                    {row.attempts} attempt
                    {row.attempts === 1 ? "" : "s"}
                    {row.fallbackUsed ? " · fallback" : ""}
                  </p>
                </li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto rounded-xl border border-brand-ink/10 bg-brand-paper md:block">
              <table className="w-full text-left text-xs">
                <caption className="sr-only">
                  Recent AI calls, newest first
                </caption>
                <thead className="border-b border-brand-ink/10 text-brand-muted">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Time
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Feature
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Model
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Status
                    </th>
                    <th
                      scope="col"
                      className="px-3 py-2 text-right font-medium"
                    >
                      Latency
                    </th>
                    <th
                      scope="col"
                      className="px-3 py-2 text-right font-medium"
                    >
                      Attempts
                    </th>
                    <th
                      scope="col"
                      className="px-3 py-2 text-right font-medium"
                    >
                      Tokens in / out
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr
                      key={row._id}
                      className="border-b border-brand-ink/5 last:border-0"
                    >
                      <td className="whitespace-nowrap px-3 py-2 text-brand-muted">
                        {time(row._creationTime)}
                      </td>
                      <td className="px-3 py-2 text-brand-ink">
                        {FEATURE_LABELS[row.feature]}
                        <span className="ml-1 text-brand-muted">
                          ({row.operation})
                        </span>
                      </td>
                      <td className="px-3 py-2 font-mono text-brand-ink">
                        {row.model}
                        {row.fallbackUsed && (
                          <span className="ml-1.5 rounded bg-brand-accent/20 px-1 py-px font-sans text-[10px] text-brand-accentDark">
                            fallback
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        <span
                          className={clsx(
                            "rounded-full border px-2 py-0.5",
                            STATUS_STYLES[row.status],
                          )}
                        >
                          {STATUS_LABELS[row.status]}
                        </span>
                        {row.errorCode && (
                          <span className="ml-1.5 font-mono text-brand-muted">
                            {row.errorCode}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right font-mono">
                        {ms(row.latencyMs)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono">
                        {row.attempts}
                      </td>
                      <td className="px-3 py-2 text-right font-mono text-brand-muted">
                        {row.inputTokens ?? "–"} / {row.outputTokens ?? "–"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
};

export default ActivityDashboard;
