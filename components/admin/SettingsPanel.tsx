"use client";

import { PageHeader } from "@/components/ui/page-header";
import { useAdminFetch } from "@/components/admin/useAdminFetch";
import { getAdminAiRateLimitDefaults } from "@/lib/admin/settings";

type SettingsResponse = {
  aiRateLimits: ReturnType<typeof getAdminAiRateLimitDefaults>;
};

export function SettingsPanel({
  initialData,
}: {
  initialData?: SettingsResponse | null;
} = {}) {
  const { data, error, loading } = useAdminFetch<SettingsResponse>(
    initialData ? null : "/api/admin/settings",
  );
  const payload = initialData ?? data;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin"
        title="Settings"
        description="Per-user AI rate limits are not configurable yet. Current global defaults are shown below."
      />
      {loading && !payload ? (
        <p className="text-sm text-brand-muted">Loading settings…</p>
      ) : null}
      {error && !payload ? (
        <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
      ) : null}
      {payload ? (
        <div className="rounded-xl border border-brand-ink/10 bg-brand-paper p-5 shadow-sm">
          <h2 className="font-display text-lg font-semibold text-brand-ink">
            AI rate limits
          </h2>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-brand-muted">Generations per minute</dt>
              <dd className="font-display text-xl font-semibold tabular-nums">
                {payload.aiRateLimits.generationsPerMinute}
              </dd>
            </div>
            <div>
              <dt className="text-brand-muted">Window</dt>
              <dd className="font-display text-xl font-semibold tabular-nums">
                {payload.aiRateLimits.windowMs / 1000}s
              </dd>
            </div>
            <div>
              <dt className="text-brand-muted">Scope</dt>
              <dd className="font-medium">{payload.aiRateLimits.scope}</dd>
            </div>
          </dl>
          <p className="mt-4 text-sm text-brand-muted">
            {payload.aiRateLimits.note}
          </p>
        </div>
      ) : null}
    </div>
  );
}
