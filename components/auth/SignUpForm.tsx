"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";

import { AuthShell } from "@/components/auth/AuthShell";
import { PasswordField } from "@/components/auth/PasswordField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";

export function SignUpForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setPending(true);
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");

    const { error: signUpError } = await authClient.signUp.email({
      name: name || email.split("@")[0] || "there",
      email,
      password,
      callbackURL: "/loggedin/start",
    });

    if (signUpError) {
      setPending(false);
      setError(signUpError.message || "Couldn't create your account.");
      return;
    }

    router.push(`/auth/verify?email=${encodeURIComponent(email)}`);
    router.refresh();
  };

  return (
    <AuthShell
      title="Create your account"
      description="Use email and a password, or continue with Google."
      googleLabel="Continue with Google"
      alternate={{
        prompt: "Already have an account?",
        href: "/auth/login",
        label: "Sign in",
      }}
    >
      <form onSubmit={onSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="name" className="text-brand-ink">
            Name
          </Label>
          <Input
            id="name"
            name="name"
            type="text"
            autoComplete="name"
            disabled={pending}
            className="border-brand-ink/15 bg-brand-paper text-brand-ink"
          />
        </div>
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
        <PasswordField
          id="password"
          label="Password"
          autoComplete="new-password"
          disabled={pending}
        />
        <p className="text-xs text-brand-muted">At least 8 characters.</p>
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
            "Create account"
          )}
        </Button>
      </form>
    </AuthShell>
  );
}
