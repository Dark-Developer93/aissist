"use client";

import { ReactNode } from "react";
import Link from "next/link";

import { SheetClose } from "@/components/ui/sheet";

/** Link that also closes the mobile nav sheet when clicked. */
const MobileNavCloseLink = ({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) => {
  return (
    <SheetClose asChild>
      <Link href={href} className={className}>
        {children}
      </Link>
    </SheetClose>
  );
};

export default MobileNavCloseLink;
