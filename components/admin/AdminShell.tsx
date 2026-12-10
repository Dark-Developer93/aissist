"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity,
  ClipboardList,
  LayoutDashboard,
  Moon,
  Settings,
  Shield,
  Sun,
  Users,
} from "lucide-react";
import clsx from "clsx";
import type { ReactNode } from "react";
import { useTheme } from "next-themes";

import Logo from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";

const NAV = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/activity", label: "AI activity", icon: Activity },
  { href: "/admin/users", label: "Users", icon: Users },
  { href: "/admin/audit", label: "Audit", icon: ClipboardList },
  { href: "/admin/settings", label: "Settings", icon: Settings },
] as const;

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
          className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-2 pb-2 sm:px-6"
          aria-label="Admin"
        >
          {NAV.map((item) => {
            const active =
              item.href === "/admin"
                ? pathname === "/admin"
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
