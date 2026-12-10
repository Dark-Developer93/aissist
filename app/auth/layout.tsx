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
    <div className="flex min-h-screen flex-col bg-brand-cream">
      <header className="flex h-16 items-center px-4 lg:px-6">
        <Link href="/" className="flex items-center">
          <Logo />
        </Link>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-10">
        {children}
      </main>
    </div>
  );
}
