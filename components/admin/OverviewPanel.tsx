"use client";

import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Coins,
  Sparkles,
  UserPlus,
  Users,
} from "lucide-react";

import type { OverviewMetrics } from "@/lib/admin/overview";
import { PageHeader } from "@/components/ui/page-header";
import { SparkBars } from "@/components/admin/SparkBars";
import { StatCard } from "@/components/admin/StatCard";
import { useAdminFetch } from "@/components/admin/useAdminFetch";

export function OverviewPanel({
  initialData,
}: {
  initialData?: OverviewMetrics | null;
} = {}) {
  const { data, error, loading } = useAdminFetch<OverviewMetrics>(
    initialData ? null : "/api/admin/overview",
  );
  const overview = initialData ?? data;

  if (loading && !overview) {
    return <p className="text-sm text-brand-muted">Loading overview…</p>;
  }
  if (error && !overview) {
    return <p className="text-sm text-red-700 dark:text-red-300">{error}</p>;
  }
  if (!overview) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin"
        title="Overview"
        description="Users, tasks, and AI spend for the last 30 days. Costs use the phase-1 model price tables stored on each AI call."
      />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={<Users className="h-3.5 w-3.5" />}
          label="Total users"
          value={String(overview.totalUsers)}
        />
        <StatCard
          icon={<UserPlus className="h-3.5 w-3.5" />}
          label="Active (7d / 30d)"
          value={`${overview.activeUsers7d} / ${overview.activeUsers30d}`}
        />
        <StatCard
          icon={<CheckCircle2 className="h-3.5 w-3.5" />}
          label="Tasks created / done"
          value={`${overview.tasksCreated30d} / ${overview.tasksCompleted30d}`}
          hint="Last 30 days"
        />
        <StatCard
          icon={<Activity className="h-3.5 w-3.5" />}
          label="AI requests"
          value={String(overview.aiRequests30d)}
          hint={`${overview.aiTokens30d.toLocaleString()} tokens`}
        />
        <StatCard
          icon={<Coins className="h-3.5 w-3.5" />}
          label="Est. AI cost"
          value={overview.aiCostUsd30d}
          hint="From stored cost_micro_usd"
        />
        <StatCard
          icon={<AlertTriangle className="h-3.5 w-3.5" />}
          label="Error rate"
          value={`${Math.round(overview.errorRate30d * 1000) / 10}%`}
          tone={overview.errorRate30d > 0.05 ? "warn" : "default"}
          hint="Non-success AI calls"
        />
        <StatCard
          icon={<Sparkles className="h-3.5 w-3.5" />}
          label="AI tokens"
          value={overview.aiTokens30d.toLocaleString()}
          hint="Input + output"
        />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <SparkBars
          label="New signups (30d)"
          values={overview.signupsByDay.map((d) => ({
            date: d.date,
            value: d.count,
          }))}
        />
        <SparkBars
          label="AI requests per day"
          values={overview.aiByDay.map((d) => ({
            date: d.date,
            value: d.requests,
          }))}
        />
      </div>
    </div>
  );
}
