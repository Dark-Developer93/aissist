"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "convex/react";
import clsx from "clsx";

import { api } from "@/convex/_generated/api";
import { primaryItems } from "@/utils";
import MobileNavCloseLink from "@/components/nav/MobileNavCloseLink";
import { useWorkspace } from "@/components/providers/WorkspaceProvider";
import { isNeonDataBackend } from "@/lib/data/backend";
import { useNeonAdminMe } from "@/lib/query/hooks";

function PrimaryNavListView({
  isAdmin,
  inOrg,
  linkClassName,
  iconClassName,
  closeOnNavigate,
}: {
  isAdmin: boolean;
  inOrg: boolean;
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
        .filter((item) => !("orgOnly" in item && item.orgOnly) || inOrg)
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
  const { orgId } = useWorkspace();
  return (
    <PrimaryNavListView
      isAdmin={me.data?.isAdmin === true}
      inOrg={Boolean(orgId)}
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
      inOrg={false}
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
