import {
  AlertTriangle,
  CalendarDays,
  Flag,
  CalendarOff,
  type LucideIcon,
} from "lucide-react";

export type QuickFilterId =
  | "due-today"
  | "overdue"
  | "high-priority"
  | "no-due-date";

export type QuickFilter = {
  id: QuickFilterId;
  href: string;
  title: string;
  description: string;
  icon: LucideIcon;
};

export const quickFilters: QuickFilter[] = [
  {
    id: "due-today",
    href: "/loggedin/filter-labels/filters/due-today",
    title: "Due today",
    description: "Tasks due on your local calendar day",
    icon: CalendarDays,
  },
  {
    id: "overdue",
    href: "/loggedin/filter-labels/filters/overdue",
    title: "Overdue",
    description: "Past your local midnight and still open",
    icon: AlertTriangle,
  },
  {
    id: "high-priority",
    href: "/loggedin/filter-labels/filters/high-priority",
    title: "High priority",
    description: "Open tasks marked High or Highest",
    icon: Flag,
  },
  {
    id: "no-due-date",
    href: "/loggedin/filter-labels/filters/no-due-date",
    title: "No due date",
    description: "Open tasks without a due date",
    icon: CalendarOff,
  },
];

export function isQuickFilterId(value: string): value is QuickFilterId {
  return quickFilters.some((filter) => filter.id === value);
}

export function getQuickFilter(id: string): QuickFilter | undefined {
  return quickFilters.find((filter) => filter.id === id);
}
