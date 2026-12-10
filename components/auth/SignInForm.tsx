"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Loader2 } from "lucide-react";

import { AuthShell } from "@/components/auth/AuthShell";
import { PasswordField } from "@/components/auth/PasswordField";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth-client";

export function SignInForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setPending(true);
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "").trim();
    const password = String(form.get("password") ?? "");

    const { error: signInError } = await authClient.signIn.email({
      email,
      password,
      callbackURL: "/loggedin/start",
    });

    if (signInError) {
      setPending(false);
      if (signInError.status === 403) {
        setError(
          "Verify your email before signing in. Check your inbox for the link.",
        );
        return;
      }
      setError(signInError.message || "Couldn't sign in. Check your details.");
      return;
    }

    router.push("/loggedin/start");
    router.refresh();
  };

  return (
    <AuthShell
      title="Welcome back"
      description="Sign in with email or Google to get back to your tasks."
      googleLabel="Continue with Google"
      alternate={{
        prompt: "New to AIssist?",
        href: "/auth/signup",
        label: "Create an account",
      }}
    >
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
        <PasswordField
          id="password"
          label="Password"
          autoComplete="current-password"
          disabled={pending}
        />
        <div className="flex justify-end">
          <Link
            href="/auth/forgot-password"
            className="text-xs font-medium text-brand-muted underline underline-offset-2 hover:text-brand-ink"
          >
            Forgot password?
          </Link>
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
            "Sign in"
          )}
        </Button>
      </form>
    </AuthShell>
  );
}
