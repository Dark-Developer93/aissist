"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";

import { AuthShell } from "@/components/auth/AuthShell";
import { PasswordField } from "@/components/auth/PasswordField";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

export function ResetPasswordForm({ token }: { token: string | null }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(
    token ? null : "This reset link is missing or invalid.",
  );
  const [pending, setPending] = useState(false);

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) return;
    setError(null);
    setPending(true);
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    const confirm = String(form.get("confirm") ?? "");
    if (password !== confirm) {
      setPending(false);
      setError("Passwords don't match.");
      return;
    }

    const { error: resetError } = await authClient.resetPassword({
      newPassword: password,
      token,
    });

    if (resetError) {
      setPending(false);
      setError(resetError.message || "Couldn't reset your password.");
      return;
    }

    router.push("/auth/login?reset=1");
    router.refresh();
  };

  return (
    <AuthShell
      title="Choose a new password"
      description="Pick something memorable — at least 8 characters."
      alternate={{
        prompt: "Back to",
        href: "/auth/login",
        label: "sign in",
      }}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <PasswordField
          id="password"
          label="New password"
          autoComplete="new-password"
          disabled={pending || !token}
        />
        <PasswordField
          id="confirm"
          label="Confirm password"
          autoComplete="new-password"
          disabled={pending || !token}
        />
        {error ? (
          <p role="alert" className="text-sm text-red-700 dark:text-red-300">
            {error}
          </p>
        ) : null}
        <Button
          type="submit"
          size="lg"
          disabled={pending || !token}
          className="w-full bg-brand-accent text-brand-ink hover:bg-brand-accentLight"
        >
          {pending ? (
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
          ) : (
            "Update password"
          )}
        </Button>
      </form>
    </AuthShell>
  );
}
