import Link from "next/link";
import type { ReactNode } from "react";

import { GoogleAuthButton } from "@/components/auth/GoogleAuthButton";

export function AuthShell({
  title,
  description,
  children,
  alternate,
  googleLabel,
  footerNote,
}: {
  title: string;
  description: string;
  children: ReactNode;
  alternate: { prompt: string; href: string; label: string };
  googleLabel?: string;
  footerNote?: ReactNode;
}) {
  return (
    <div className="w-full max-w-sm rounded-2xl border border-brand-ink/10 bg-brand-paper p-8 shadow-soft">
      <p className="text-eyebrow">AIssist</p>
      <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight text-brand-ink">
        {title}
      </h1>
      <p className="mt-2 text-sm text-brand-muted">{description}</p>

      <div className="mt-8 space-y-4">{children}</div>

      {googleLabel ? (
        <>
          <div className="relative my-6">
            <div aria-hidden className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-brand-ink/10" />
            </div>
            <div className="relative flex justify-center text-xs uppercase tracking-wide">
              <span className="bg-brand-paper px-3 text-brand-muted">or</span>
            </div>
          </div>
          <GoogleAuthButton label={googleLabel} />
        </>
      ) : null}

      <p className="mt-6 text-center text-sm text-brand-muted">
        {alternate.prompt}{" "}
        <Link
          href={alternate.href}
          className="font-medium text-brand-ink underline underline-offset-4 hover:text-brand-accentDark"
        >
          {alternate.label}
        </Link>
      </p>

      {footerNote ? (
        <div className="mt-6 text-center text-xs text-brand-muted">
          {footerNote}
        </div>
      ) : null}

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
