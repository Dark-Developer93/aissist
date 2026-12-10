"use client";

import { useQuery } from "convex/react";

import { api } from "@/convex/_generated/api";
import Todos from "@/components/todos/Todos";
import Loading from "@/components/loading/Loading";
import { PageHeader } from "@/components/ui/page-header";
import {
  getQuickFilter,
  type QuickFilterId,
} from "@/components/labels/quickFilters";
import { buildNestedPageCrumbs } from "@/lib/navigation/taskOrigin";

export default function FilterTodos({ filterId }: { filterId: QuickFilterId }) {
  const tzOffsetMinutes = new Date().getTimezoneOffset();
  const filter = getQuickFilter(filterId);

  const dueToday = useQuery(
    api.queries.todos.todayTodos,
    filterId === "due-today" ? { tzOffsetMinutes } : "skip",
  );
  const overdue = useQuery(
    api.queries.todos.overdueTodos,
    filterId === "overdue" ? { tzOffsetMinutes } : "skip",
  );
  const highPriority = useQuery(
    api.queries.todos.highPriorityTodos,
    filterId === "high-priority" ? {} : "skip",
  );
  const noDueDate = useQuery(
    api.queries.todos.noDueDateTodos,
    filterId === "no-due-date" ? {} : "skip",
  );

  const items = (() => {
    switch (filterId) {
      case "due-today":
        return dueToday;
      case "overdue":
        return overdue;
      case "high-priority":
        return highPriority;
      case "no-due-date":
        return noDueDate;
      default: {
        const exhaustiveCheck: never = filterId;
        return exhaustiveCheck;
      }
    }
  })();

  if (!filter || items === undefined) {
    return <Loading />;
  }

  const openItems = items.filter((todo) => !todo.isCompleted);

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumbs={buildNestedPageCrumbs({
          parent: {
            label: "Filters & Labels",
            href: "/loggedin/filter-labels",
          },
          current: filter.title,
        })}
        eyebrow="Filter"
        title={filter.title}
        description={filter.description}
      />
      <div className="surface-paper px-3 sm:px-4">
        {openItems.length === 0 ? (
          <p className="px-1 py-8 text-center text-sm text-brand-muted">
            {filterId === "no-due-date"
              ? "Every task currently has a due date."
              : "No matching open tasks."}
          </p>
        ) : (
          <Todos
            items={openItems}
            isoverdue={filterId === "overdue" ? true : undefined}
          />
        )}
      </div>
    </div>
  );
}
