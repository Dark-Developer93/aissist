"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";

import { AuthShell } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function VerifyEmailCard({ email }: { email?: string }) {
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const resend = async () => {
    if (!email) {
      setMessage("Open the link from your signup email, or sign in again.");
      return;
    }
    setPending(true);
    setMessage(null);
    const { error } = await authClient.sendVerificationEmail({
      email,
      callbackURL: "/loggedin/start",
    });
    setPending(false);
    if (error) {
      setMessage(error.message || "Couldn't resend the email.");
      return;
    }
    setMessage("Verification email sent. Check your inbox.");
  };

  return (
    <AuthShell
      title="Verify your email"
      description="We sent a confirmation link. Open it to activate your account."
      alternate={{
        prompt: "Wrong address?",
        href: "/auth/signup",
        label: "Sign up again",
      }}
      footerNote={
        email ? (
          <span>
            Sent to <span className="text-brand-ink">{email}</span>
          </span>
        ) : null
      }
    >
      <div className="space-y-4">
        <p className="rounded-lg border border-brand-ink/10 bg-brand-cream/60 px-3 py-3 text-sm text-brand-ink dark:bg-brand-ink/5">
          After you verify, you can sign in and start capturing tasks.
        </p>
        {message ? (
          <p role="status" className="text-sm text-brand-muted">
            {message}
          </p>
        ) : null}
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={resend}
          className="w-full border-brand-ink/15"
        >
          {pending ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          ) : (
            "Resend verification email"
          )}
        </Button>
      </div>
    </AuthShell>
  );
}
