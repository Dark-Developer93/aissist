import { ReactNode } from "react";

import AppBreadcrumb from "@/components/nav/AppBreadcrumb";
import type { DetailCrumb } from "@/lib/navigation/taskOrigin";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  breadcrumbs?: DetailCrumb[];
  className?: string;
}

/** Display-font page title used across authenticated views. */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  breadcrumbs,
  className,
}: PageHeaderProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between",
        className,
      )}
    >
      <div className="min-w-0 space-y-1.5 sm:flex-1">
        {breadcrumbs && breadcrumbs.length > 0 ? (
          <AppBreadcrumb crumbs={breadcrumbs} className="mb-1" />
        ) : null}
        {eyebrow ? <p className="text-eyebrow">{eyebrow}</p> : null}
        <h1 className="font-display text-2xl font-semibold tracking-tight text-brand-ink md:text-3xl">
          {title}
        </h1>
        {description ? (
          <p className="max-w-xl text-sm text-brand-muted">{description}</p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      ) : null}
    </div>
  );
}
