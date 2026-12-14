"use client";

import Link from "next/link";
import { useState } from "react";
import { Menu } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import Logo from "@/components/brand/Logo";
import { WeMaAdMark } from "@/components/brand/WeMaAdMark";
import AddTaskNavButton from "@/components/add-tasks/AddTaskNavButton";
import UserProfile from "@/components/user-profile/UserProfile";
import SearchForm from "@/components/nav/SearchForm";
import PrimaryNavList from "@/components/nav/PrimaryNavList";
import ProjectsNavLink from "@/components/nav/ProjectsNavLink";
import WorkspaceSwitcher from "@/components/nav/WorkspaceSwitcher";

const MobileNav = ({
  navTitle = "",
  navLink = "#",
}: {
  navTitle?: string;
  navLink?: string;
}) => {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-brand-ink/10 bg-brand-cream/95 px-4 backdrop-blur lg:h-16 lg:px-6">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button
            variant="outline"
            size="icon"
            className="shrink-0 border-brand-ink/15 bg-brand-paper md:hidden"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </Button>
        </SheetTrigger>
        <SheetContent
          side="left"
          className="flex w-[min(100%,20rem)] flex-col gap-0 border-brand-ink/10 bg-brand-paper p-0"
        >
          <div className="flex h-14 items-center border-b border-brand-ink/10 px-4">
            <Logo />
          </div>
          <div className="flex flex-1 flex-col overflow-y-auto px-3 py-4 text-sm">
            <AddTaskNavButton onAfterClick={() => setOpen(false)} />
            <p className="mb-2 px-3 text-eyebrow">Workspace</p>
            <WorkspaceSwitcher />
            <nav className="grid gap-0.5" aria-label="Primary">
              <PrimaryNavList closeOnNavigate />
              <ProjectsNavLink closeOnNavigate />
            </nav>
          </div>
          <div className="border-t border-brand-ink/10 p-4">
            <UserProfile />
            <div className="mt-3 flex items-center justify-center gap-1.5 text-[10px] uppercase tracking-wide text-brand-muted/70">
              <span>by</span>
              <WeMaAdMark variant="icon" height={16} className="rounded-sm" />
              <span>WeMaAd</span>
            </div>
          </div>
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 items-center gap-3">
        {navTitle ? (
          <Link
            href={navLink}
            className="hidden max-w-[8rem] truncate font-display text-sm font-semibold text-brand-ink sm:block md:max-w-none"
          >
            {navTitle}
          </Link>
        ) : null}
        <div className="min-w-0 flex-1">
          <SearchForm />
        </div>
        <Link href="/loggedin" className="hidden shrink-0 sm:flex md:hidden">
          <Logo className="text-lg" />
        </Link>
      </div>
    </header>
  );
};

export default MobileNav;
