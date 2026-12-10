"use client";

import Link from "next/link";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { DialogClose } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { DetailCrumb } from "@/lib/navigation/taskOrigin";

/**
 * Theme-token breadcrumb trail for nested pages and the task details dialog.
 * Pass `inDialog` so origin/project crumbs can close the dialog via DialogClose.
 */
export default function AppBreadcrumb({
  crumbs,
  className,
  inDialog = false,
}: {
  crumbs: DetailCrumb[];
  className?: string;
  inDialog?: boolean;
}) {
  if (crumbs.length === 0) return null;

  return (
    <Breadcrumb className={cn(className)}>
      <BreadcrumbList>
        {crumbs.map((crumb, index) => {
          const isLast = index === crumbs.length - 1;
          let content;
          if (crumb.current || (isLast && !crumb.href)) {
            content = (
              <BreadcrumbPage title={crumb.label}>{crumb.label}</BreadcrumbPage>
            );
          } else if (inDialog && crumb.closesDialog && crumb.href) {
            content = (
              <DialogClose asChild>
                <BreadcrumbLink asChild>
                  <Link href={crumb.href} title={crumb.label}>
                    {crumb.label}
                  </Link>
                </BreadcrumbLink>
              </DialogClose>
            );
          } else if (crumb.href) {
            content = (
              <BreadcrumbLink asChild>
                <Link href={crumb.href} title={crumb.label}>
                  {crumb.label}
                </Link>
              </BreadcrumbLink>
            );
          } else {
            content = (
              <BreadcrumbPage title={crumb.label}>{crumb.label}</BreadcrumbPage>
            );
          }

          return (
            <BreadcrumbItem key={`${crumb.href ?? "current"}:${crumb.label}`}>
              {index > 0 ? <BreadcrumbSeparator /> : null}
              {content}
            </BreadcrumbItem>
          );
        })}
      </BreadcrumbList>
    </Breadcrumb>
  );
}
