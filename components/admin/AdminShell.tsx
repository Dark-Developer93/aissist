"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  Building2,
  ClipboardList,
  Coins,
  LayoutDashboard,
  Moon,
  Settings,
  Shield,
  Sun,
  Users,
} from "lucide-react";
import clsx from "clsx";
import { useEffect, useRef, type ReactNode } from "react";
import { useTheme } from "next-themes";

import Logo from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";

function AdminThemeToggle() {
  const { resolvedTheme, setTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={() => setTheme(dark ? "light" : "dark")}
    >
      {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </Button>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const base = pathname.startsWith("/admin-preview")
    ? "/admin-preview"
    : "/admin";
  const nav = [
    { href: base, label: "Overview", icon: LayoutDashboard },
    { href: `${base}/activity`, label: "AI activity", icon: Activity },
    { href: `${base}/usage`, label: "AI usage", icon: Coins },
    { href: `${base}/users`, label: "Users", icon: Users },
    { href: `${base}/orgs`, label: "Organizations", icon: Building2 },
    { href: `${base}/audit`, label: "Audit", icon: ClipboardList },
    { href: `${base}/settings`, label: "Settings", icon: Settings },
  ] as const;
  const navRef = useRef<HTMLElement>(null);

  // On phones the tab row scrolls sideways; keep the current tab visible.
  useEffect(() => {
    navRef.current
      ?.querySelector<HTMLElement>('[aria-current="page"]')
      ?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [pathname]);

  return (
    <div className="min-h-screen bg-brand-cream text-brand-ink">
      <div className="border-b border-brand-ink/10 bg-brand-paper/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link href="/loggedin" className="shrink-0">
              <Logo />
            </Link>
            <span className="hidden items-center gap-1.5 rounded-md border border-brand-accent/40 bg-brand-accent/15 px-2 py-0.5 text-[11px] font-medium uppercase tracking-wide text-brand-accentDark sm:inline-flex">
              <Shield className="h-3 w-3" aria-hidden />
              Admin
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/loggedin"
              className="text-xs font-medium text-brand-muted hover:text-brand-ink"
            >
              Back to app
            </Link>
            <AdminThemeToggle />
          </div>
        </div>
        <nav
          ref={navRef}
          className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-2 pb-2 sm:px-6"
          aria-label="Admin"
        >
          {nav.map((item) => {
            const active =
              item.href === base
                ? pathname === base
                : pathname === item.href ||
                  pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors",
                  active
                    ? "bg-brand-ink text-brand-cream"
                    : "text-brand-muted hover:bg-brand-ink/5 hover:text-brand-ink",
                )}
              >
                <item.icon className="h-4 w-4" aria-hidden />
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-8">
        {children}
      </main>
    </div>
  );
}
