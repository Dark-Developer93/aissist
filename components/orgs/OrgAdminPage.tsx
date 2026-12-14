"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { useWorkspace } from "@/components/providers/WorkspaceProvider";
import { Button } from "@/components/ui/button";
import { isNeonDataBackend } from "@/lib/data/backend";
import { neonApi } from "@/lib/query/api-client";
import { queryKeys } from "@/lib/query/keys";
import { PLAN_LABELS, type UserPlanId } from "@/lib/ai/plans";

export default function OrgAdminPage({ orgId }: { orgId: string }) {
  const neon = isNeonDataBackend();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { setOrgId, orgId: activeOrgId } = useWorkspace();
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"admin" | "member">("member");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const orgQuery = useQuery({
    queryKey: queryKeys.orgs.one(orgId),
    queryFn: async () => (await neonApi.orgs.get(orgId)).org,
    enabled: neon,
  });
  const membersQuery = useQuery({
    queryKey: queryKeys.orgs.members(orgId),
    queryFn: async () => (await neonApi.orgs.members(orgId)).members,
    enabled: neon,
  });
  const invitesQuery = useQuery({
    queryKey: queryKeys.orgs.invites(orgId),
    queryFn: async () => (await neonApi.orgs.invites(orgId)).invites,
    enabled: neon,
  });
  const auditQuery = useQuery({
    queryKey: queryKeys.orgs.audit(orgId),
    queryFn: async () => (await neonApi.orgs.audit(orgId)).entries,
    enabled: neon,
  });

  const inviteMutation = useMutation({
    mutationFn: () => neonApi.orgs.createInvite(orgId, inviteEmail, inviteRole),
    onSuccess: () => {
      setInviteEmail("");
      setMessage("Invite sent.");
      setError(null);
      queryClient
        .invalidateQueries({
          queryKey: queryKeys.orgs.invites(orgId),
        })
        .catch(() => undefined);
      queryClient
        .invalidateQueries({
          queryKey: queryKeys.orgs.audit(orgId),
        })
        .catch(() => undefined);
    },
    onError: (err: Error) => {
      setError(err.message);
      setMessage(null);
    },
  });

  if (!neon) {
    return (
      <p className="text-sm text-brand-muted">
        Organizations are available on the Neon production backend.
      </p>
    );
  }

  const org = orgQuery.data;
  const canManage = org?.role === "owner" || org?.role === "admin";
  const isOwner = org?.role === "owner";

  if (orgQuery.isLoading) {
    return <p className="text-sm text-brand-muted">Loading organization…</p>;
  }

  if (!org) {
    return (
      <p className="text-sm text-red-600 dark:text-red-400">
        Organization not found or you are not a member.
      </p>
    );
  }

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="font-display text-2xl font-semibold text-brand-ink">
          {org.name}
        </h1>
        <p className="text-sm text-brand-muted">
          Plan {PLAN_LABELS[org.plan as UserPlanId] ?? org.plan} · {org.seats}{" "}
          seat{org.seats === 1 ? "" : "s"} · {org.memberCount} member
          {org.memberCount === 1 ? "" : "s"} · your role: {org.role}
        </p>
        {org.aiCap != null ? (
          <p className="text-xs text-brand-muted">
            Default per-member AI cap: {org.aiCap.toLocaleString()}{" "}
            credits/month
          </p>
        ) : (
          <p className="text-xs text-brand-muted">
            No default per-member AI cap (pool only).
          </p>
        )}
      </header>

      {message ? (
        <p className="text-sm text-brand-accentDark">{message}</p>
      ) : null}
      {error ? (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      ) : null}

      <section className="space-y-3">
        <h2 className="font-display text-lg font-semibold text-brand-ink">
          Members
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[36rem] text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-brand-muted">
              <tr>
                <th className="py-2 pr-3 font-medium">Name</th>
                <th className="py-2 pr-3 font-medium">Role</th>
                <th className="py-2 pr-3 font-medium">AI this month</th>
                <th className="py-2 pr-3 font-medium">Cap</th>
                <th className="py-2 font-medium">Actions</th>
              </tr>
            </thead>
            <tbody>
              {(membersQuery.data ?? []).map((member) => (
                <tr
                  key={member.id}
                  className="border-t border-brand-ink/10 text-brand-ink"
                >
                  <td className="py-2.5 pr-3">
                    <div className="font-medium">{member.name}</div>
                    <div className="text-xs text-brand-muted">
                      {member.email}
                    </div>
                  </td>
                  <td className="py-2.5 pr-3">
                    {canManage && member.role !== "owner" ? (
                      <select
                        className="rounded-md border border-brand-ink/15 bg-brand-paper px-2 py-1"
                        value={member.role}
                        onChange={async (event) => {
                          try {
                            await neonApi.orgs.updateMember(orgId, {
                              userId: member.userId,
                              role: event.target.value,
                            });
                            queryClient
                              .invalidateQueries({
                                queryKey: queryKeys.orgs.members(orgId),
                              })
                              .catch(() => undefined);
                            queryClient
                              .invalidateQueries({
                                queryKey: queryKeys.orgs.audit(orgId),
                              })
                              .catch(() => undefined);
                          } catch (err) {
                            setError(
                              err instanceof Error
                                ? err.message
                                : "Could not change role",
                            );
                          }
                        }}
                      >
                        <option value="admin">admin</option>
                        <option value="member">member</option>
                        {isOwner ? <option value="owner">owner</option> : null}
                      </select>
                    ) : (
                      member.role
                    )}
                  </td>
                  <td className="py-2.5 pr-3 tabular-nums">
                    {member.creditsUsedThisMonth.toLocaleString()}
                  </td>
                  <td className="py-2.5 pr-3">
                    {canManage ? (
                      <input
                        type="number"
                        min={0}
                        placeholder="None"
                        defaultValue={member.aiCap ?? undefined}
                        className="w-24 rounded-md border border-brand-ink/15 bg-brand-paper px-2 py-1"
                        onBlur={async (event) => {
                          const raw = event.target.value.trim();
                          const next = raw === "" ? null : Number(raw);
                          try {
                            await neonApi.orgs.updateMember(orgId, {
                              userId: member.userId,
                              aiCap: next,
                            });
                            queryClient
                              .invalidateQueries({
                                queryKey: queryKeys.orgs.members(orgId),
                              })
                              .catch(() => undefined);
                          } catch (err) {
                            setError(
                              err instanceof Error
                                ? err.message
                                : "Could not update cap",
                            );
                          }
                        }}
                      />
                    ) : (
                      member.aiCap ?? "—"
                    )}
                  </td>
                  <td className="py-2.5">
                    {canManage && member.role !== "owner" ? (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={async () => {
                          try {
                            await neonApi.orgs.updateMember(orgId, {
                              userId: member.userId,
                              remove: true,
                            });
                            queryClient
                              .invalidateQueries({
                                queryKey: queryKeys.orgs.members(orgId),
                              })
                              .catch(() => undefined);
                            queryClient
                              .invalidateQueries({
                                queryKey: queryKeys.orgs.one(orgId),
                              })
                              .catch(() => undefined);
                          } catch (err) {
                            setError(
                              err instanceof Error
                                ? err.message
                                : "Could not remove member",
                            );
                          }
                        }}
                      >
                        Remove
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {canManage ? (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-semibold text-brand-ink">
            Pending invites
          </h2>
          <form
            className="flex flex-wrap items-end gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              inviteMutation.mutate();
            }}
          >
            <label htmlFor="org-invite-email" className="grid gap-1 text-sm">
              <span className="text-brand-muted">Email</span>
              <input
                id="org-invite-email"
                type="email"
                required
                value={inviteEmail}
                onChange={(event) => setInviteEmail(event.target.value)}
                className="rounded-md border border-brand-ink/15 bg-brand-paper px-3 py-2"
              />
            </label>
            <label htmlFor="org-invite-role" className="grid gap-1 text-sm">
              <span className="text-brand-muted">Role</span>
              <select
                id="org-invite-role"
                value={inviteRole}
                onChange={(event) =>
                  setInviteRole(event.target.value as "admin" | "member")
                }
                className="rounded-md border border-brand-ink/15 bg-brand-paper px-3 py-2"
              >
                <option value="member">member</option>
                <option value="admin">admin</option>
              </select>
            </label>
            <Button type="submit" disabled={inviteMutation.isPending}>
              Send invite
            </Button>
          </form>
          <ul className="space-y-2 text-sm">
            {(invitesQuery.data ?? []).map((invite) => (
              <li
                key={invite.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-brand-ink/10 bg-brand-paper px-3 py-2"
              >
                <span>
                  {invite.email} · {invite.role} · expires{" "}
                  {new Date(invite.expiresAt).toLocaleDateString()}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={async () => {
                    await neonApi.orgs.revokeInvite(orgId, invite.id);
                    queryClient
                      .invalidateQueries({
                        queryKey: queryKeys.orgs.invites(orgId),
                      })
                      .catch(() => undefined);
                  }}
                >
                  Revoke
                </Button>
              </li>
            ))}
            {(invitesQuery.data ?? []).length === 0 ? (
              <li className="text-brand-muted">No pending invites.</li>
            ) : null}
          </ul>
        </section>
      ) : null}

      {canManage ? (
        <section className="space-y-3">
          <h2 className="font-display text-lg font-semibold text-brand-ink">
            Audit log
          </h2>
          <ul className="space-y-2 text-sm">
            {(auditQuery.data ?? []).map((entry) => (
              <li
                key={entry.id}
                className="rounded-lg border border-brand-ink/10 bg-brand-paper px-3 py-2"
              >
                <div className="font-medium text-brand-ink">{entry.action}</div>
                <div className="text-xs text-brand-muted">
                  {entry.actorEmail}
                  {entry.target ? ` → ${entry.target}` : ""} ·{" "}
                  {new Date(entry.createdAt).toLocaleString()}
                </div>
              </li>
            ))}
            {(auditQuery.data ?? []).length === 0 ? (
              <li className="text-brand-muted">No audit entries yet.</li>
            ) : null}
          </ul>
        </section>
      ) : null}

      <section className="flex flex-wrap gap-2 border-t border-brand-ink/10 pt-6">
        {!isOwner ? (
          <Button
            variant="outline"
            onClick={async () => {
              await neonApi.orgs.leave(orgId);
              if (activeOrgId === orgId) setOrgId(null);
              queryClient
                .invalidateQueries({
                  queryKey: queryKeys.orgs.all,
                })
                .catch(() => undefined);
              router.push("/loggedin");
            }}
          >
            Leave organization
          </Button>
        ) : (
          <Button
            variant="destructive"
            onClick={async () => {
              if (
                !window.confirm(
                  "Delete this organization and all of its shared tasks?",
                )
              ) {
                return;
              }
              await neonApi.orgs.remove(orgId);
              if (activeOrgId === orgId) setOrgId(null);
              queryClient
                .invalidateQueries({
                  queryKey: queryKeys.orgs.all,
                })
                .catch(() => undefined);
              router.push("/loggedin");
            }}
          >
            Delete organization
          </Button>
        )}
      </section>
    </div>
  );
}
