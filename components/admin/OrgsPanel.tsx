"use client";

import { useCallback, useState } from "react";

import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { useAdminFetch } from "@/components/admin/useAdminFetch";
import { PLAN_LABELS, USER_PLANS, type UserPlanId } from "@/lib/ai/plans";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type AdminOrgRow = {
  id: string;
  name: string;
  slug: string;
  plan: string;
  seats: number;
  aiCap: number | null;
  memberCount: number;
  createdAt: string;
};

type OrgsResponse = { orgs: AdminOrgRow[] };

function OrgRow({
  org,
  busy,
  onSave,
}: {
  org: AdminOrgRow;
  busy: boolean;
  onSave: (orgId: string, plan: UserPlanId, seats: number) => Promise<void>;
}) {
  const [plan, setPlanLocal] = useState(org.plan);
  const [seats, setSeats] = useState(String(org.seats));

  const handleSave = useCallback(() => {
    onSave(org.id, plan as UserPlanId, Math.max(1, Number(seats) || 1)).catch(
      () => undefined,
    );
  }, [onSave, org.id, plan, seats]);

  return (
    <tr className="border-t border-brand-ink/10">
      <td className="px-4 py-3">
        <div className="font-medium text-brand-ink">{org.name}</div>
        <div className="text-xs text-brand-muted">{org.slug}</div>
      </td>
      <td className="px-4 py-3 tabular-nums">{org.memberCount}</td>
      <td className="px-4 py-3">
        <Select value={plan} onValueChange={setPlanLocal}>
          <SelectTrigger className="h-9 w-36">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {USER_PLANS.map((id) => (
              <SelectItem key={id} value={id}>
                {PLAN_LABELS[id]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </td>
      <td className="px-4 py-3">
        <input
          type="number"
          min={1}
          value={seats}
          onChange={(event) => setSeats(event.target.value)}
          className="h-9 w-20 rounded-md border border-brand-ink/15 bg-brand-cream px-2"
        />
      </td>
      <td className="px-4 py-3">
        <Button size="sm" disabled={busy} onClick={handleSave}>
          Save
        </Button>
      </td>
    </tr>
  );
}

export default function OrgsPanel() {
  const { data, error, loading, reload } =
    useAdminFetch<OrgsResponse>("/api/admin/orgs");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const setPlan = useCallback(
    async (orgId: string, plan: UserPlanId, seats: number) => {
      setBusyId(orgId);
      setMessage(null);
      try {
        const response = await fetch(`/api/admin/orgs/${orgId}/plan`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ plan, seats }),
        });
        if (!response.ok) {
          const body = await response.json().catch(() => null);
          throw new Error(body?.error || "Failed to update plan");
        }
        setMessage(`Updated ${orgId} to ${plan} (${seats} seats).`);
        reload().catch(() => undefined);
      } catch (err) {
        setMessage(err instanceof Error ? err.message : "Update failed");
      } finally {
        setBusyId(null);
      }
    },
    [reload],
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Organizations"
        description="Assign Team/Business plans and seat counts. Checkout is deferred — Coming soon for self-serve."
      />
      {message ? <p className="text-sm text-brand-muted">{message}</p> : null}
      {loading ? (
        <p className="text-sm text-brand-muted">Loading organizations…</p>
      ) : null}
      {error ? (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      ) : null}
      <div className="overflow-x-auto rounded-xl border border-brand-ink/10 bg-brand-paper">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead className="border-b border-brand-ink/10 text-xs uppercase tracking-wide text-brand-muted">
            <tr>
              <th className="px-4 py-3 font-medium">Org</th>
              <th className="px-4 py-3 font-medium">Members</th>
              <th className="px-4 py-3 font-medium">Plan</th>
              <th className="px-4 py-3 font-medium">Seats</th>
              <th className="px-4 py-3 font-medium">Save</th>
            </tr>
          </thead>
          <tbody>
            {(data?.orgs ?? []).map((org) => (
              <OrgRow
                key={org.id}
                org={org}
                busy={busyId === org.id}
                onSave={setPlan}
              />
            ))}
            {(data?.orgs ?? []).length === 0 && !loading ? (
              <tr>
                <td
                  colSpan={5}
                  className="px-4 py-6 text-center text-brand-muted"
                >
                  No organizations yet.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </div>
  );
}
