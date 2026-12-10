import Link from "next/link";

import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";

interface AuthCardProps {
  title: string;
  description: string;
  buttonLabel: string;
  alternate: { prompt: string; href: string; label: string };
}

/**
 * The only sign-in method is Google (NextAuth + Convex adapter), so both
 * /auth/login and /auth/signup render this single-button card. Signing in
 * with Google for the first time creates the account.
 */
export function AuthCard({
  title,
  description,
  buttonLabel,
  alternate,
}: AuthCardProps) {
  return (
    <div className="w-full max-w-sm rounded-2xl border border-brand-ink/10 bg-brand-paper p-8 shadow-soft">
      <p className="text-eyebrow">AIssist</p>
      <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-brand-ink">
        {title}
      </h1>
      <p className="mt-2 text-sm text-brand-muted">{description}</p>

      <div className="mt-8">
        <GoogleSignInButton label={buttonLabel} />
      </div>

      <p className="mt-6 text-center text-sm text-brand-muted">
        {alternate.prompt}{" "}
        <Link
          href={alternate.href}
          className="font-medium text-brand-ink underline underline-offset-4 hover:text-brand-accentDark"
        >
          {alternate.label}
        </Link>
      </p>

      <p className="mt-8 border-t border-brand-ink/10 pt-6 text-center text-xs leading-relaxed text-brand-muted">
        By continuing you agree to the{" "}
        <Link href="/terms" className="underline underline-offset-2">
          Terms
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="underline underline-offset-2">
          Privacy Policy
        </Link>
        .
      </p>
    </div>
  );
}
