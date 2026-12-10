import { getQuickFilter } from "@/components/labels/quickFilters";

export type OriginCrumb = {
  label: string;
  href: string;
  kind:
    | "inbox"
    | "today"
    | "upcoming"
    | "projects"
    | "project"
    | "filter-labels"
    | "label"
    | "filter"
    | "search"
    | "review"
    | "settings"
    | "activity"
    | "other";
};

export type TaskOriginContext = {
  /** Display name when the path is a project detail page. */
  projectName?: string | null;
  /** Display name when the path is a label detail page. */
  labelName?: string | null;
};

/**
 * Map the current logged-in pathname to the "where you came from" crumb used
 * in the task details dialog (and as the parent crumb on nested list pages).
 */
export function getTaskDialogOrigin(
  pathname: string,
  context: TaskOriginContext = {},
): OriginCrumb {
  const path = pathname.split("?")[0] || "/loggedin";

  if (path === "/loggedin" || path === "/loggedin/") {
    return { label: "Inbox", href: "/loggedin", kind: "inbox" };
  }
  if (path === "/loggedin/today" || path.startsWith("/loggedin/today/")) {
    return { label: "Today", href: "/loggedin/today", kind: "today" };
  }
  if (path === "/loggedin/upcoming" || path.startsWith("/loggedin/upcoming/")) {
    return { label: "Upcoming", href: "/loggedin/upcoming", kind: "upcoming" };
  }
  if (path === "/loggedin/projects") {
    return { label: "Projects", href: "/loggedin/projects", kind: "projects" };
  }

  const projectMatch = path.match(/^\/loggedin\/projects\/([^/]+)\/?$/);
  if (projectMatch) {
    return {
      label: context.projectName?.trim() || "Project",
      href: `/loggedin/projects/${projectMatch[1]}`,
      kind: "project",
    };
  }

  if (path === "/loggedin/filter-labels") {
    return {
      label: "Filters & Labels",
      href: "/loggedin/filter-labels",
      kind: "filter-labels",
    };
  }

  const labelMatch = path.match(/^\/loggedin\/filter-labels\/([^/]+)\/?$/);
  if (labelMatch && labelMatch[1] !== "filters") {
    return {
      label: context.labelName?.trim() || "Label",
      href: `/loggedin/filter-labels/${labelMatch[1]}`,
      kind: "label",
    };
  }

  const filterMatch = path.match(
    /^\/loggedin\/filter-labels\/filters\/([^/]+)\/?$/,
  );
  if (filterMatch) {
    const filter = getQuickFilter(filterMatch[1]);
    return {
      label: filter?.title || "Filter",
      href: `/loggedin/filter-labels/filters/${filterMatch[1]}`,
      kind: "filter",
    };
  }

  const searchMatch = path.match(/^\/loggedin\/search\/([^/]+)\/?$/);
  if (searchMatch) {
    let query = searchMatch[1];
    try {
      query = decodeURIComponent(searchMatch[1]);
    } catch {
      // Keep the raw segment if decoding fails.
    }
    return {
      label: query ? `Search: ${query}` : "Search",
      href: `/loggedin/search/${searchMatch[1]}`,
      kind: "search",
    };
  }

  if (path === "/loggedin/review" || path.startsWith("/loggedin/review/")) {
    return {
      label: "Weekly review",
      href: "/loggedin/review",
      kind: "review",
    };
  }
  if (path === "/loggedin/settings" || path.startsWith("/loggedin/settings/")) {
    return {
      label: "Settings",
      href: "/loggedin/settings",
      kind: "settings",
    };
  }
  if (path === "/loggedin/activity" || path.startsWith("/loggedin/activity/")) {
    return {
      label: "AI activity",
      href: "/loggedin/activity",
      kind: "activity",
    };
  }

  return { label: "Workspace", href: "/loggedin", kind: "other" };
}

export type DetailCrumb = {
  label: string;
  href?: string;
  /** When true, render as the current page (non-link). */
  current?: boolean;
  /**
   * Close the open dialog when activated (used for origin / parent crumbs
   * inside the task details dialog).
   */
  closesDialog?: boolean;
};

/**
 * Build the task-details dialog trail:
 * Origin › [Parent task] › Project
 * Dedupes when origin is already the same project page.
 */
export function buildTaskDetailCrumbs(options: {
  origin: OriginCrumb;
  project?: { id: string; name: string } | null;
  parent?: { id: string; name: string } | null;
}): DetailCrumb[] {
  const crumbs: DetailCrumb[] = [
    {
      label: options.origin.label,
      href: options.origin.href,
      closesDialog: true,
    },
  ];

  if (options.parent?.name) {
    crumbs.push({
      label: options.parent.name,
      href: options.parent.id ? `#task-${options.parent.id}` : undefined,
      closesDialog: true,
    });
  }

  if (options.project?.name) {
    const projectHref = `/loggedin/projects/${options.project.id}`;
    const sameAsOrigin =
      options.origin.kind === "project" && options.origin.href === projectHref;
    if (!sameAsOrigin) {
      crumbs.push({
        label: options.project.name,
        href: projectHref,
        closesDialog: true,
      });
    } else if (!options.parent) {
      // On a project page with no parent crumb, keep a single project crumb.
      crumbs[0] = {
        label: options.project.name,
        href: projectHref,
        closesDialog: true,
      };
    }
  }

  return crumbs;
}

/**
 * Nested list pages: parent list › current page.
 */
export function buildNestedPageCrumbs(options: {
  parent: { label: string; href: string };
  current: string;
}): DetailCrumb[] {
  return [
    { label: options.parent.label, href: options.parent.href },
    { label: options.current, current: true },
  ];
}
