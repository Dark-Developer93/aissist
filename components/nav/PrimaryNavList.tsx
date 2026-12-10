"use client";

import Link from "next/link";
import { useQuery } from "convex/react";

import { api } from "@/convex/_generated/api";
import { primaryItems } from "@/utils";

/**
 * The primary nav links. Items marked adminOnly are shown only to admins,
 * as reported by Convex (the route itself is also guarded there).
 */
const PrimaryNavList = ({
  linkClassName,
  iconClassName,
}: {
  linkClassName: string;
  iconClassName: string;
}) => {
  const isAdmin = useQuery(api.admin.viewerIsAdmin) === true;
  return (
    <>
      {primaryItems
        .filter((item) => !("adminOnly" in item && item.adminOnly) || isAdmin)
        .map((item) => (
          <Link href={item.href} className={linkClassName} key={item._id}>
            <item.navicon className={iconClassName} />
            {item.label}
          </Link>
        ))}
    </>
  );
};

export default PrimaryNavList;
