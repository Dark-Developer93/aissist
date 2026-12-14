"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import Logo from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { isNeonDataBackend } from "@/lib/data/backend";
import { neonApi } from "@/lib/query/api-client";
import { setActiveWorkspaceOrgId } from "@/lib/orgs/workspace-header";

type InvitePreview = {
  orgName: string;
  orgSlug: string;
  email: string;
  role: string;
  expiresAt: string;
  accepted: boolean;
  expired: boolean;
};

export default function InviteAcceptClient({ token }: { token: string }) {
  const router = useRouter();
  const [preview, setPreview] = useState<InvitePreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState(false);

  useEffect(() => {
    if (!isNeonDataBackend()) {
      setError("Invites require the Neon production backend.");
      setLoading(false);
      return;
    }
    neonApi.orgs
      .previewInvite(token)
      .then(setPreview)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, [token]);

  const accept = useCallback(async () => {
    setAccepting(true);
    setError(null);
    try {
      const result = await neonApi.orgs.acceptInvite(token);
      try {
        window.localStorage.setItem("aissist.workspaceOrgId", result.orgId);
      } catch {
        /* ignore */
      }
      setActiveWorkspaceOrgId(result.orgId);
      router.push("/loggedin");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not accept";
      if (message.toLowerCase().includes("unauthorized")) {
        router.push(
          `/auth/login?next=${encodeURIComponent(`/invite/${token}`)}`,
        );
        return;
      }
      setError(message);
    } finally {
      setAccepting(false);
    }
  }, [router, token]);

  return (
    <div className="w-full max-w-md rounded-2xl border border-brand-ink/10 bg-brand-paper p-8 shadow-sm">
      <Logo className="mb-6" />
      {loading ? (
        <p className="text-sm text-brand-muted">Loading invite…</p>
      ) : null}
      {error ? (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      ) : null}
      {preview ? (
        <div className="space-y-4">
          <h1 className="font-display text-2xl font-semibold">
            Join {preview.orgName}
          </h1>
          <p className="text-sm text-brand-muted">
            You were invited as <strong>{preview.role}</strong> ({preview.email}
            ).
          </p>
          {preview.accepted ? (
            <p className="text-sm text-brand-muted">
              This invite was already accepted.
            </p>
          ) : null}
          {preview.expired ? (
            <p className="text-sm text-brand-muted">This invite has expired.</p>
          ) : null}
          {!preview.accepted && !preview.expired ? (
            <div className="flex flex-wrap gap-2">
              <Button onClick={accept} disabled={accepting}>
                {accepting ? "Accepting…" : "Accept invite"}
              </Button>
              <Button variant="outline" asChild>
                <Link
                  href={`/auth/signup?next=${encodeURIComponent(`/invite/${token}`)}`}
                >
                  Create account
                </Link>
              </Button>
              <Button variant="ghost" asChild>
                <Link
                  href={`/auth/login?next=${encodeURIComponent(`/invite/${token}`)}`}
                >
                  Sign in
                </Link>
              </Button>
            </div>
          ) : (
            <Button asChild>
              <Link href="/loggedin">Go to app</Link>
            </Button>
          )}
        </div>
      ) : null}
    </div>
  );
}
