import { notFound } from "next/navigation";

import AppShell from "@/components/nav/AppShell";
import {
  getQuickFilter,
  isQuickFilterId,
} from "@/components/labels/quickFilters";
import FilterTodos from "./FilterTodos";

export default function QuickFilterPage({
  params,
}: {
  params: { filter: string };
}) {
  if (!isQuickFilterId(params.filter)) {
    notFound();
  }

  const filter = getQuickFilter(params.filter);

  return (
    <AppShell
      navTitle={filter?.title ?? "Filter"}
      navLink="/loggedin/filter-labels"
    >
      <FilterTodos filterId={params.filter} />
    </AppShell>
  );
}
