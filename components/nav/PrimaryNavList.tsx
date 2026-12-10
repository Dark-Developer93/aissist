"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "convex/react";
import clsx from "clsx";

import { api } from "@/convex/_generated/api";
import { primaryItems } from "@/utils";
import MobileNavCloseLink from "@/components/nav/MobileNavCloseLink";
import { isNeonDataBackend } from "@/lib/data/backend";
import { useNeonAdminMe } from "@/lib/query/hooks";

function PrimaryNavListView({
  isAdmin,
  linkClassName,
  iconClassName,
  closeOnNavigate,
}: {
  isAdmin: boolean;
  linkClassName?: string;
  iconClassName?: string;
  closeOnNavigate: boolean;
}) {
  const pathname = usePathname();
  const NavLink = closeOnNavigate ? MobileNavCloseLink : Link;

  return (
    <>
      {primaryItems
        .filter((item) => !("adminOnly" in item && item.adminOnly) || isAdmin)
        .map((item) => {
          const active =
            item.href === "/loggedin"
              ? pathname === "/loggedin"
              : pathname === item.href || pathname.startsWith(`${item.href}/`);

          return (
            <NavLink
              href={item.href}
              key={item._id}
              aria-current={active ? "page" : undefined}
              className={clsx(
                "group flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors",
                active
                  ? "bg-brand-ink text-brand-cream shadow-sm"
                  : "text-brand-muted hover:bg-brand-ink/5 hover:text-brand-ink",
                linkClassName,
              )}
            >
              <item.navicon
                className={clsx(
                  "h-4 w-4 shrink-0 transition-colors",
                  active
                    ? "text-brand-accent"
                    : "text-brand-muted group-hover:text-brand-accentDark",
                  iconClassName,
                )}
                aria-hidden
              />
              {item.label}
            </NavLink>
          );
        })}
    </>
  );
}

function PrimaryNavListNeon({
  linkClassName,
  iconClassName,
  closeOnNavigate,
}: {
  linkClassName?: string;
  iconClassName?: string;
  closeOnNavigate: boolean;
}) {
  const me = useNeonAdminMe(true);
  return (
    <PrimaryNavListView
      isAdmin={me.data?.isAdmin === true}
      linkClassName={linkClassName}
      iconClassName={iconClassName}
      closeOnNavigate={closeOnNavigate}
    />
  );
}

function PrimaryNavListConvex({
  linkClassName,
  iconClassName,
  closeOnNavigate,
}: {
  linkClassName?: string;
  iconClassName?: string;
  closeOnNavigate: boolean;
}) {
  const isAdmin = useQuery(api.admin.viewerIsAdmin) === true;
  return (
    <PrimaryNavListView
      isAdmin={isAdmin}
      linkClassName={linkClassName}
      iconClassName={iconClassName}
      closeOnNavigate={closeOnNavigate}
    />
  );
}

/**
 * The primary nav links. Items marked adminOnly are shown only to admins.
 */
const PrimaryNavList = ({
  linkClassName,
  iconClassName,
  closeOnNavigate = false,
}: {
  linkClassName?: string;
  iconClassName?: string;
  /** When true, wraps links in SheetClose for the mobile drawer. */
  closeOnNavigate?: boolean;
} = {}) => {
  const props = { linkClassName, iconClassName, closeOnNavigate };
  if (isNeonDataBackend()) return <PrimaryNavListNeon {...props} />;
  return <PrimaryNavListConvex {...props} />;
};

export default PrimaryNavList;
