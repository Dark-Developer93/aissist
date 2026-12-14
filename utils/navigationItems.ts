import {
  Activity,
  Calendar,
  CalendarDays,
  Grid2X2,
  Inbox,
  Shield,
  Sparkles,
  UserCheck,
} from "lucide-react";

export const primaryItems = [
  {
    _id: "1",
    href: "/loggedin",
    navicon: Inbox,
    label: "Inbox",
  },
  {
    _id: "2",
    href: "/loggedin/today",
    navicon: Calendar,
    label: "Today",
  },
  {
    _id: "3",
    href: "/loggedin/upcoming",
    navicon: CalendarDays,
    label: "Upcoming",
  },
  {
    _id: "assigned",
    href: "/loggedin/assigned",
    navicon: UserCheck,
    label: "Assigned to me",
    orgOnly: true,
  },
  {
    _id: "4",
    href: "/loggedin/filter-labels",
    navicon: Grid2X2,
    label: "Filter & Labels",
  },
  {
    _id: "5",
    href: "/loggedin/review",
    navicon: Sparkles,
    label: "Weekly review",
  },
  {
    _id: "6",
    href: "/loggedin/activity",
    navicon: Activity,
    label: "AI activity",
    adminOnly: true,
  },
  {
    _id: "7",
    href: "/admin",
    navicon: Shield,
    label: "Admin",
    adminOnly: true,
  },
];
