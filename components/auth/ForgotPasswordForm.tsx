"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";

import { AuthShell } from "@/components/auth/AuthShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";

export function ForgotPasswordForm() {
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setPending(true);
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();

    const { error: resetError } = await authClient.requestPasswordReset({
      email,
      redirectTo: "/auth/reset-password",
    });

    setPending(false);
    if (resetError) {
      setError(resetError.message || "Couldn't send a reset email.");
      return;
    }
    setSent(true);
  };

  return (
    <AuthShell
      title="Forgot password"
      description="We'll email you a link to choose a new password."
      alternate={{
        prompt: "Remembered it?",
        href: "/auth/login",
        label: "Back to sign in",
      }}
    >
      {sent ? (
        <p className="rounded-lg border border-brand-ink/10 bg-brand-cream/60 px-3 py-3 text-sm text-brand-ink dark:bg-brand-ink/5">
          If an account exists for that email, a reset link is on its way. Check
          your inbox (and spam).
        </p>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email" className="text-brand-ink">
              Email
            </Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              disabled={pending}
              className="border-brand-ink/15 bg-brand-paper text-brand-ink"
            />
          </div>
          {error ? (
            <p role="alert" className="text-sm text-red-700 dark:text-red-300">
              {error}
            </p>
          ) : null}
          <Button
            type="submit"
            size="lg"
            disabled={pending}
            className="w-full bg-brand-accent text-brand-ink hover:bg-brand-accentLight"
          >
            {pending ? (
              <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
            ) : (
              "Send reset link"
            )}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
