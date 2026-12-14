import { ReactNode } from "react";

import { cn } from "@/lib/utils";
import MobileNav from "@/components/nav/MobileNav";
import Sidebar from "@/components/nav/Sidebar";

interface AppShellProps {
  children: ReactNode;
  navTitle?: string;
  navLink?: string;
  contentClassName?: string;
}

/**
 * Shared chrome for every authenticated page: cream canvas, ink sidebar,
 * sticky top bar. From the lg breakpoint (laptops) the sidebar is locked to the viewport while
 * only the main column scrolls; phones and tablets use the drawer and document scrolling.
 */
const AppShell = ({
  children,
  navTitle,
  navLink,
  contentClassName,
}: AppShellProps) => {
  return (
    <div className="grid min-h-screen w-full bg-brand-cream lg:h-dvh lg:grid-cols-[240px_1fr] lg:overflow-hidden xl:grid-cols-[272px_1fr]">
      <Sidebar />
      <div className="flex min-w-0 flex-col lg:min-h-0 lg:overflow-y-auto">
        <MobileNav navTitle={navTitle} navLink={navLink} />
        <main
          className={cn(
            "flex flex-1 flex-col gap-4 p-4 pb-28 sm:p-6 lg:px-10 xl:px-16",
            contentClassName,
          )}
        >
          <div className="mx-auto w-full max-w-3xl animate-fade-up">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
};

export default AppShell;
