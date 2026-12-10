import type { Metadata } from "next";
import Link from "next/link";

import Logo from "@/components/brand/Logo";

export const metadata: Metadata = {
  title: "AIssist — sign in",
  description: "Sign in to AIssist to manage your tasks.",
};

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-brand-cream text-brand-ink">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-gradient-to-b from-brand-ink/[0.04] to-transparent dark:from-brand-accent/10"
      />
      <header className="relative z-10 flex h-16 items-center px-4 lg:px-6">
        <Link href="/" className="flex items-center">
          <Logo />
        </Link>
      </header>
      <main className="relative z-10 flex flex-1 items-center justify-center px-4 py-10">
        {children}
      </main>
    </div>
  );
}
