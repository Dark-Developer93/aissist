"use client";

import { Coins, Sparkles, Users } from "lucide-react";

import type { MonthlyUsageBreakdown } from "@/lib/admin/usage";
import { FEATURE_LABELS, type AiFeature } from "@/lib/admin/features";
import { PageHeader } from "@/components/ui/page-header";
import { StatCard } from "@/components/admin/StatCard";
import { useAdminFetch } from "@/components/admin/useAdminFetch";

function featureLabel(feature: string): string {
  return FEATURE_LABELS[feature as AiFeature] ?? feature;
}

export function UsagePanel({
  initialData,
}: {
  initialData?: MonthlyUsageBreakdown | null;
} = {}) {
  const { data, error, loading } = useAdminFetch<MonthlyUsageBreakdown>(
    initialData ? null : "/api/admin/usage",
  );
  const usage = initialData ?? data;

  if (loading && !usage) {
    return <p className="text-sm text-brand-muted">Loading usage…</p>;
  }
  if (error && !usage) {
    return <p className="text-sm text-red-700 dark:text-red-300">{error}</p>;
  }
  if (!usage) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin"
        title="AI usage"
        description={`Cost and credits for ${usage.month} (UTC), by user, feature, and model.`}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={<Users className="h-3.5 w-3.5" />}
          label="Users with usage"
          value={String(usage.totals.users)}
        />
        <StatCard
          icon={<Sparkles className="h-3.5 w-3.5" />}
          label="Credits used"
          value={usage.totals.creditsUsed.toLocaleString()}
        />
        <StatCard
          icon={<Coins className="h-3.5 w-3.5" />}
          label="Est. cost"
          value={usage.totals.costUsd}
        />
        <StatCard
          label="AI calls"
          value={usage.totals.callCount.toLocaleString()}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="overflow-x-auto rounded-xl border border-brand-ink/10 bg-brand-paper shadow-sm">
          <h2 className="border-b border-brand-ink/10 px-3 py-2 font-display text-sm font-semibold">
            By user
          </h2>
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-brand-ink/10 text-xs uppercase tracking-wide text-brand-muted">
              <tr>
                <th className="px-3 py-2 font-medium">User</th>
                <th className="px-3 py-2 font-medium">Plan</th>
                <th className="px-3 py-2 font-medium">Credits</th>
                <th className="px-3 py-2 font-medium">Cost</th>
              </tr>
            </thead>
            <tbody>
              {usage.byUser.map((row) => (
                <tr key={row.userId} className="border-b border-brand-ink/5">
                  <td className="max-w-[12rem] truncate px-3 py-2">
                    {row.email}
                  </td>
                  <td className="px-3 py-2">{row.plan}</td>
                  <td className="px-3 py-2 tabular-nums">{row.creditsUsed}</td>
                  <td className="px-3 py-2 tabular-nums">{row.costUsd}</td>
                </tr>
              ))}
              {usage.byUser.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-3 py-6 text-center text-brand-muted"
                  >
                    No usage this month.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <div className="space-y-6">
          <div className="overflow-x-auto rounded-xl border border-brand-ink/10 bg-brand-paper shadow-sm">
            <h2 className="border-b border-brand-ink/10 px-3 py-2 font-display text-sm font-semibold">
              By feature
            </h2>
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-brand-ink/10 text-xs uppercase tracking-wide text-brand-muted">
                <tr>
                  <th className="px-3 py-2 font-medium">Feature</th>
                  <th className="px-3 py-2 font-medium">Calls</th>
                  <th className="px-3 py-2 font-medium">Credits</th>
                  <th className="px-3 py-2 font-medium">Cost</th>
                </tr>
              </thead>
              <tbody>
                {usage.byFeature.map((row) => (
                  <tr key={row.feature} className="border-b border-brand-ink/5">
                    <td className="px-3 py-2">{featureLabel(row.feature)}</td>
                    <td className="px-3 py-2 tabular-nums">{row.calls}</td>
                    <td className="px-3 py-2 tabular-nums">{row.credits}</td>
                    <td className="px-3 py-2 tabular-nums">{row.costUsd}</td>
                  </tr>
                ))}
                {usage.byFeature.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-3 py-6 text-center text-brand-muted"
                    >
                      No calls this month.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>

          <div className="overflow-x-auto rounded-xl border border-brand-ink/10 bg-brand-paper shadow-sm">
            <h2 className="border-b border-brand-ink/10 px-3 py-2 font-display text-sm font-semibold">
              By model
            </h2>
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-brand-ink/10 text-xs uppercase tracking-wide text-brand-muted">
                <tr>
                  <th className="px-3 py-2 font-medium">Model</th>
                  <th className="px-3 py-2 font-medium">Calls</th>
                  <th className="px-3 py-2 font-medium">Credits</th>
                  <th className="px-3 py-2 font-medium">Cost</th>
                </tr>
              </thead>
              <tbody>
                {usage.byModel.map((row) => (
                  <tr key={row.model} className="border-b border-brand-ink/5">
                    <td className="px-3 py-2 font-mono text-xs">{row.model}</td>
                    <td className="px-3 py-2 tabular-nums">{row.calls}</td>
                    <td className="px-3 py-2 tabular-nums">{row.credits}</td>
                    <td className="px-3 py-2 tabular-nums">{row.costUsd}</td>
                  </tr>
                ))}
                {usage.byModel.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-3 py-6 text-center text-brand-muted"
                    >
                      No calls this month.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {usage.freeTierToday ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="overflow-x-auto rounded-xl border border-brand-ink/10 bg-brand-paper shadow-sm">
            <h2 className="border-b border-brand-ink/10 px-3 py-2 font-display text-sm font-semibold">
              Free tier today ({usage.freeTierToday.pacificDay} Pacific)
            </h2>
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-brand-ink/10 text-xs uppercase tracking-wide text-brand-muted">
                <tr>
                  <th className="px-3 py-2 font-medium">Model</th>
                  <th className="px-3 py-2 font-medium">Today</th>
                  <th className="px-3 py-2 font-medium">Guard / RPD</th>
                  <th className="px-3 py-2 font-medium">RPM / TPM</th>
                </tr>
              </thead>
              <tbody>
                {usage.freeTierToday.byModel.map((row) => (
                  <tr key={row.model} className="border-b border-brand-ink/5">
                    <td className="px-3 py-2 font-mono text-xs">{row.model}</td>
                    <td className="px-3 py-2 tabular-nums">{row.calls}</td>
                    <td className="px-3 py-2 tabular-nums">
                      {row.guardLimit} / {row.projectRpd}
                    </td>
                    <td className="px-3 py-2 tabular-nums text-xs">
                      {row.rpmGuardLimit}/{row.rpm} ·{" "}
                      {(row.tpmGuardLimit / 1000).toFixed(0)}k/
                      {(row.tpm / 1000).toFixed(0)}k
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="overflow-x-auto rounded-xl border border-brand-ink/10 bg-brand-paper shadow-sm">
            <h2 className="border-b border-brand-ink/10 px-3 py-2 font-display text-sm font-semibold">
              Top users today
            </h2>
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-brand-ink/10 text-xs uppercase tracking-wide text-brand-muted">
                <tr>
                  <th className="px-3 py-2 font-medium">User</th>
                  <th className="px-3 py-2 font-medium">Calls</th>
                </tr>
              </thead>
              <tbody>
                {usage.freeTierToday.topUsers.map((row) => (
                  <tr key={row.userId} className="border-b border-brand-ink/5">
                    <td className="max-w-[14rem] truncate px-3 py-2">
                      {row.email}
                    </td>
                    <td className="px-3 py-2 tabular-nums">{row.calls}</td>
                  </tr>
                ))}
                {usage.freeTierToday.topUsers.length === 0 ? (
                  <tr>
                    <td
                      colSpan={2}
                      className="px-3 py-6 text-center text-brand-muted"
                    >
                      No calls today (Pacific).
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}
    </div>
  );
}
