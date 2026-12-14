import Link from "next/link";
import { Sparkles } from "lucide-react";

import Logo from "@/components/brand/Logo";
import { WeMaAdMark } from "@/components/brand/WeMaAdMark";
import AddTaskNavButton from "@/components/add-tasks/AddTaskNavButton";
import UserProfile from "@/components/user-profile/UserProfile";
import PrimaryNavList from "./PrimaryNavList";
import ProjectsNavLink from "./ProjectsNavLink";
import UsageMeter from "./UsageMeter";
import WorkspaceSwitcher from "./WorkspaceSwitcher";

const Sidebar = () => {
  return (
    <aside className="hidden h-dvh border-r border-brand-ink/10 bg-brand-paper lg:sticky lg:top-0 lg:flex lg:flex-col">
      <div className="flex h-16 shrink-0 items-center border-b border-brand-ink/10 px-5 lg:px-6">
        <Link href="/loggedin" className="flex items-center">
          <Logo />
        </Link>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-4 lg:px-4">
        <AddTaskNavButton />
        <p className="mb-2 px-3 text-eyebrow">Workspace</p>
        <WorkspaceSwitcher />
        <nav className="grid gap-0.5 text-sm" aria-label="Primary">
          <PrimaryNavList />
          <ProjectsNavLink />
        </nav>
      </div>
      <div className="shrink-0 space-y-3 border-t border-brand-ink/10 p-4">
        <UsageMeter />
        <div className="rounded-xl border border-brand-ink/10 bg-brand-cream/80 p-3">
          <div className="flex items-center gap-2 text-brand-accentDark">
            <Sparkles className="h-4 w-4" aria-hidden />
            <p className="font-display text-sm font-semibold text-brand-ink">
              Ask AI
            </p>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-brand-muted">
            Press{" "}
            <kbd className="rounded border border-brand-ink/15 bg-brand-paper px-1 font-mono text-[10px]">
              ⌘J
            </kbd>{" "}
            to propose changes — nothing saves until you confirm.
          </p>
        </div>
        <UserProfile />
        <div className="flex items-center justify-center gap-1.5 text-[10px] uppercase tracking-wide text-brand-muted/70">
          <span>by</span>
          <WeMaAdMark variant="icon" height={16} className="rounded-sm" />
          <span>WeMaAd</span>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;
