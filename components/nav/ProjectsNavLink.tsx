"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { FolderKanban } from "lucide-react";
import clsx from "clsx";

import MobileNavCloseLink from "@/components/nav/MobileNavCloseLink";

/** Projects entry shared by sidebar and mobile nav, with active state. */
const ProjectsNavLink = ({
  closeOnNavigate = false,
}: {
  closeOnNavigate?: boolean;
}) => {
  const pathname = usePathname();
  const active =
    pathname === "/loggedin/projects" ||
    pathname.startsWith("/loggedin/projects/");
  const Comp = closeOnNavigate ? MobileNavCloseLink : Link;

  return (
    <Comp
      href="/loggedin/projects"
      aria-current={active ? "page" : undefined}
      className={clsx(
        "group flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors",
        active
          ? "bg-brand-ink text-brand-cream shadow-sm"
          : "text-brand-muted hover:bg-brand-ink/5 hover:text-brand-ink",
      )}
    >
      <FolderKanban
        className={clsx(
          "h-4 w-4 shrink-0 transition-colors",
          active
            ? "text-brand-accent"
            : "text-brand-muted group-hover:text-brand-accentDark",
        )}
        aria-hidden
      />
      Projects
    </Comp>
  );
};

export default ProjectsNavLink;
