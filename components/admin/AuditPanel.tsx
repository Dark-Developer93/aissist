"use client";

import { PageHeader } from "@/components/ui/page-header";
import { useAdminFetch } from "@/components/admin/useAdminFetch";

type AuditResponse = {
  entries: Array<{
    id: string;
    actorEmail: string;
    action: string;
    targetEmail: string | null;
    metadata: unknown;
    createdAt: string;
  }>;
  total: number;
};

export function AuditPanel({
  initialData,
}: {
  initialData?: AuditResponse | null;
} = {}) {
  const { data, error, loading } = useAdminFetch<AuditResponse>(
    initialData ? null : "/api/admin/audit?limit=100",
  );
  const payload = initialData ?? data;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin"
        title="Audit log"
        description="Every admin role, ban, session, verification, and delete action."
      />
      {loading && !payload ? (
        <p className="text-sm text-brand-muted">Loading audit log…</p>
      ) : null}
      {error && !payload ? (
        <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
      ) : null}
      {payload ? (
        <div className="overflow-x-auto rounded-xl border border-brand-ink/10 bg-brand-paper shadow-sm">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-brand-ink/10 text-xs uppercase tracking-wide text-brand-muted">
              <tr>
                <th className="px-3 py-2 font-medium">When</th>
                <th className="px-3 py-2 font-medium">Actor</th>
                <th className="px-3 py-2 font-medium">Action</th>
                <th className="px-3 py-2 font-medium">Target</th>
                <th className="px-3 py-2 font-medium">Details</th>
              </tr>
            </thead>
            <tbody>
              {payload.entries.map((entry) => (
                <tr
                  key={entry.id}
                  className="border-b border-brand-ink/5 last:border-0"
                >
                  <td className="whitespace-nowrap px-3 py-2 text-xs text-brand-muted">
                    {new Date(entry.createdAt).toLocaleString()}
                  </td>
                  <td className="px-3 py-2">{entry.actorEmail}</td>
                  <td className="px-3 py-2 font-mono text-xs">
                    {entry.action}
                  </td>
                  <td className="px-3 py-2">{entry.targetEmail ?? "—"}</td>
                  <td className="max-w-xs truncate px-3 py-2 font-mono text-[11px] text-brand-muted">
                    {entry.metadata ? JSON.stringify(entry.metadata) : "—"}
                  </td>
                </tr>
              ))}
              {payload.entries.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-3 py-8 text-center text-brand-muted"
                  >
                    No admin actions yet.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
