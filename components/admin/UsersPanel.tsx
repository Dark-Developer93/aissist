"use client";

import { useMemo, useState } from "react";

import { PageHeader } from "@/components/ui/page-header";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAdminFetch } from "@/components/admin/useAdminFetch";
import { PLAN_LABELS, USER_PLANS, type UserPlanId } from "@/lib/ai/plans";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type AdminUserRow = {
  id: string;
  name: string;
  email: string;
  role: string;
  emailVerified: boolean;
  banned: boolean;
  banReason: string | null;
  banExpires: string | null;
  createdAt: string;
  plan: string;
  taskCount: number;
  aiRequestCount: number;
  aiCostUsd: string;
  lastActiveAt: string | null;
};

type UsersResponse = {
  users: AdminUserRow[];
  total: number;
  limit: number;
  offset: number;
};

export function UsersPanel({
  initialData,
  currentAdminId,
  initialSelectedUserId,
}: {
  initialData?: UsersResponse | null;
  currentAdminId?: string;
  /** Opens the detail drawer on first render (used by /admin-preview). */
  initialSelectedUserId?: string;
} = {}) {
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<AdminUserRow | null>(() => {
    if (!initialSelectedUserId || !initialData) return null;
    return (
      initialData.users.find((user) => user.id === initialSelectedUserId) ??
      null
    );
  });
  const [banReason, setBanReason] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const url = useMemo(() => {
    if (initialData) return null;
    const params = new URLSearchParams({ limit: "50" });
    if (q.trim()) params.set("q", q.trim());
    return `/api/admin/users?${params.toString()}`;
  }, [q, initialData]);

  const { data, error, loading, reload } = useAdminFetch<UsersResponse>(url);
  const payload = initialData ?? data;

  const run = async (
    path: string,
    body?: Record<string, unknown>,
    method: "POST" | "DELETE" = "POST",
  ) => {
    setBusy(true);
    setActionError(null);
    try {
      const res = await fetch(path, {
        method,
        credentials: "include",
        headers: body ? { "Content-Type": "application/json" } : undefined,
        body: body ? JSON.stringify(body) : undefined,
      });
      if (!res.ok) {
        const dataRes = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(dataRes?.error || `Failed (${res.status})`);
      }
      setConfirmDelete(false);
      await reload();
      if (selected) {
        const refreshed = await fetch(`/api/admin/users/${selected.id}`, {
          credentials: "include",
        });
        if (refreshed.ok) {
          const detail = (await refreshed.json()) as { user: AdminUserRow };
          setSelected(detail.user);
        } else if (method === "DELETE") {
          setSelected(null);
        }
      }
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusy(false);
    }
  };

  const fire = (
    path: string,
    body?: Record<string, unknown>,
    method: "POST" | "DELETE" = "POST",
  ) => {
    run(path, body, method).catch(() => undefined);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Admin"
        title="Users"
        description="Search accounts, change roles, verify emails, ban, revoke sessions, or delete. Every action is written to the audit log."
      />

      <Input
        value={q}
        onChange={(event) => setQ(event.target.value)}
        placeholder="Search name or email"
        aria-label="Search users"
        className="max-w-md"
        disabled={Boolean(initialData)}
      />

      {loading && !payload ? (
        <p className="text-sm text-brand-muted">Loading users…</p>
      ) : null}
      {error && !payload ? (
        <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
      ) : null}

      {payload ? (
        <ul className="space-y-2 lg:hidden" aria-label="Users">
          {payload.users.map((row) => (
            <li key={row.id}>
              <button
                type="button"
                onClick={() => setSelected(row)}
                className="w-full rounded-xl border border-brand-ink/10 bg-brand-paper p-3 text-left text-sm shadow-sm transition-colors hover:bg-brand-ink/5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium">{row.name}</p>
                    <p className="truncate text-xs text-brand-muted">
                      {row.email}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-wrap justify-end gap-1">
                    <Badge variant="outline">{row.role}</Badge>
                    {row.banned ? (
                      <Badge variant="destructive">banned</Badge>
                    ) : null}
                  </div>
                </div>
                <p className="mt-2 text-xs text-brand-muted">
                  {row.emailVerified ? "Verified" : "Not verified"} · Joined{" "}
                  {new Date(row.createdAt).toLocaleDateString()} ·{" "}
                  {row.taskCount} tasks · AI {row.aiRequestCount} (
                  {row.aiCostUsd})
                </p>
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {payload ? (
        <div className="hidden overflow-x-auto rounded-xl lg:block border border-brand-ink/10 bg-brand-paper shadow-sm">
          <table className="min-w-full text-left text-sm">
            <thead className="border-b border-brand-ink/10 text-xs uppercase tracking-wide text-brand-muted">
              <tr>
                <th className="px-3 py-2 font-medium">Name</th>
                <th className="px-3 py-2 font-medium">Email</th>
                <th className="px-3 py-2 font-medium">Role</th>
                <th className="px-3 py-2 font-medium">Verified</th>
                <th className="px-3 py-2 font-medium">Created</th>
                <th className="px-3 py-2 font-medium">Last active</th>
                <th className="px-3 py-2 font-medium">Tasks</th>
                <th className="px-3 py-2 font-medium">AI usage</th>
              </tr>
            </thead>
            <tbody>
              {payload.users.map((row) => (
                <tr
                  key={row.id}
                  className="cursor-pointer border-b border-brand-ink/5 hover:bg-brand-ink/5"
                  onClick={() => setSelected(row)}
                >
                  <td className="px-3 py-2 font-medium">{row.name}</td>
                  <td className="px-3 py-2">{row.email}</td>
                  <td className="px-3 py-2">
                    <Badge variant="outline">{row.role}</Badge>
                    {row.banned ? (
                      <Badge variant="destructive" className="ml-1">
                        banned
                      </Badge>
                    ) : null}
                  </td>
                  <td className="px-3 py-2">
                    {row.emailVerified ? "Yes" : "No"}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-xs text-brand-muted">
                    {new Date(row.createdAt).toLocaleDateString()}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 text-xs text-brand-muted">
                    {row.lastActiveAt
                      ? new Date(row.lastActiveAt).toLocaleString()
                      : "—"}
                  </td>
                  <td className="px-3 py-2 tabular-nums">{row.taskCount}</td>
                  <td className="px-3 py-2 text-xs">
                    {row.aiRequestCount} · {row.aiCostUsd}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <Sheet
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
      >
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          {selected ? (
            <>
              <SheetHeader>
                <SheetTitle>{selected.name}</SheetTitle>
                <SheetDescription>{selected.email}</SheetDescription>
              </SheetHeader>
              <div className="mt-4 space-y-3 text-sm">
                <p>
                  Role: <strong>{selected.role}</strong>
                  {selected.banned ? " · banned" : ""}
                </p>
                <p>
                  Email:{" "}
                  <strong>
                    {selected.emailVerified ? "verified" : "not verified"}
                  </strong>
                </p>
                <div className="space-y-2">
                  <Label htmlFor="user-plan">Plan</Label>
                  <Select
                    value={selected.plan}
                    disabled={busy || Boolean(initialData)}
                    onValueChange={(value) =>
                      fire(`/api/admin/users/${selected.id}/plan`, {
                        plan: value,
                      })
                    }
                  >
                    <SelectTrigger id="user-plan" className="max-w-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {USER_PLANS.map((plan) => (
                        <SelectItem key={plan} value={plan}>
                          {PLAN_LABELS[plan as UserPlanId]}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-brand-muted">
                    Admin override only — payments are not live yet.
                  </p>
                </div>
                <p>
                  Tasks: {selected.taskCount} · AI: {selected.aiRequestCount} (
                  {selected.aiCostUsd})
                </p>
                {selected.banReason ? (
                  <p className="text-brand-muted">
                    Ban reason: {selected.banReason}
                  </p>
                ) : null}
                {actionError ? (
                  <p className="text-sm text-red-700 dark:text-red-300">
                    {actionError}
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-2 pt-2">
                  {selected.role !== "admin" ? (
                    <Button
                      size="sm"
                      disabled={busy || Boolean(initialData)}
                      onClick={() =>
                        fire(`/api/admin/users/${selected.id}/role`, {
                          role: "admin",
                        })
                      }
                    >
                      Make admin
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={
                        busy ||
                        Boolean(initialData) ||
                        selected.id === currentAdminId
                      }
                      onClick={() =>
                        fire(`/api/admin/users/${selected.id}/role`, {
                          role: "user",
                        })
                      }
                    >
                      Remove admin
                    </Button>
                  )}
                  {selected.banned ? (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy || Boolean(initialData)}
                      onClick={() =>
                        fire(`/api/admin/users/${selected.id}/unban`)
                      }
                    >
                      Unban
                    </Button>
                  ) : (
                    <div className="w-full space-y-2">
                      <Label htmlFor="ban-reason">Ban reason</Label>
                      <Textarea
                        id="ban-reason"
                        value={banReason}
                        onChange={(event) => setBanReason(event.target.value)}
                        rows={2}
                      />
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={busy || Boolean(initialData)}
                        onClick={() =>
                          fire(`/api/admin/users/${selected.id}/ban`, {
                            reason: banReason,
                          })
                        }
                      >
                        Ban user
                      </Button>
                    </div>
                  )}
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={busy || Boolean(initialData)}
                    onClick={() =>
                      fire(`/api/admin/users/${selected.id}/revoke-sessions`)
                    }
                  >
                    Revoke sessions
                  </Button>
                  {!selected.emailVerified ? (
                    <>
                      <Button
                        size="sm"
                        disabled={busy || Boolean(initialData)}
                        onClick={() =>
                          fire(`/api/admin/users/${selected.id}/verify-email`)
                        }
                      >
                        Verify email
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy || Boolean(initialData)}
                        onClick={() =>
                          fire(
                            `/api/admin/users/${selected.id}/resend-verification`,
                          )
                        }
                      >
                        Resend verification
                      </Button>
                    </>
                  ) : null}
                  <Button
                    size="sm"
                    variant="destructive"
                    disabled={
                      busy ||
                      Boolean(initialData) ||
                      selected.id === currentAdminId
                    }
                    onClick={() => setConfirmDelete(true)}
                  >
                    Delete user
                  </Button>
                </div>
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this user?</AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes {selected?.email} and cascaded app data
              (tasks, AI calls, sessions). This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={!selected || busy}
              onClick={() => {
                if (!selected) return;
                fire(`/api/admin/users/${selected.id}`, undefined, "DELETE");
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
