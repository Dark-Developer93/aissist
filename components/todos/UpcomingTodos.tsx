"use client";

import { Dot } from "lucide-react";
import { useQuery } from "convex/react";

import { api } from "@/convex/_generated/api";
import AddTaskWrapper from "@/components/add-tasks/AddTaskWrapper";
import Loading from "@/components/loading/Loading";
import { PageHeader } from "@/components/ui/page-header";
import { formatDate } from "@/utils";
import { isNeonDataBackend } from "@/lib/data/backend";
import type { TodoDto } from "@/lib/data/types";
import { useNeonOverdueTodos, useNeonTodosByDate } from "@/lib/query/hooks";
import type { Doc } from "@/convex/_generated/dataModel";
import Todos from "./Todos";

type TodoItem = Doc<"todos"> | TodoDto;

function UpcomingTodosView({
  grouped,
  overdue,
}: {
  grouped: Record<string, TodoItem[]> | undefined;
  overdue: TodoItem[] | undefined;
}) {
  if (grouped === undefined || overdue === undefined) {
    return <Loading />;
  }

  const upcomingDays = Object.keys(grouped).sort();

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Schedule"
        title="Upcoming"
        description="Tasks grouped by due date."
      />
      {overdue.length > 0 ? (
        <section className="space-y-2">
          <h2 className="font-display text-sm font-semibold text-red-700 dark:text-red-300">
            Overdue
          </h2>
          <div className="surface-paper px-3 sm:px-4">
            <Todos items={overdue} isoverdue />
          </div>
        </section>
      ) : null}
      <div className="surface-paper px-3 py-2 sm:px-4">
        <AddTaskWrapper />
      </div>
      <div className="space-y-6">
        {upcomingDays.length === 0 ? (
          <p className="rounded-xl border border-dashed border-brand-ink/15 px-4 py-10 text-center text-sm text-brand-muted">
            No upcoming tasks with due dates.
          </p>
        ) : (
          upcomingDays.map((dueDateKey) => {
            const items = grouped[dueDateKey];
            const displayDate = items[0]?.dueDate ?? dueDateKey;
            return (
              <section key={dueDateKey} className="space-y-2">
                <p className="flex items-center gap-1 font-display text-sm font-semibold text-brand-ink">
                  {formatDate(displayDate)}
                  <Dot className="h-4 w-4 text-brand-muted" aria-hidden />
                  {formatDate(displayDate, "weekday")}
                </p>
                <div className="surface-paper px-3 sm:px-4">
                  <Todos items={items} />
                </div>
              </section>
            );
          })
        )}
      </div>
    </div>
  );
}

function UpcomingTodosConvex() {
  const tzOffsetMinutes = new Date().getTimezoneOffset();
  const groupTodosByDate = useQuery(api.queries.todos.groupTodosByDate, {
    tzOffsetMinutes,
  });
  const overdueTodos = useQuery(api.queries.todos.overdueTodos, {
    tzOffsetMinutes,
  });
  return (
    <UpcomingTodosView grouped={groupTodosByDate} overdue={overdueTodos} />
  );
}

function UpcomingTodosNeon() {
  const tzOffsetMinutes = new Date().getTimezoneOffset();
  const neonGrouped = useNeonTodosByDate(tzOffsetMinutes);
  const neonOverdue = useNeonOverdueTodos(tzOffsetMinutes);
  return (
    <UpcomingTodosView grouped={neonGrouped.data} overdue={neonOverdue.data} />
  );
}

export default function UpcomingTodos() {
  if (isNeonDataBackend()) return <UpcomingTodosNeon />;
  return <UpcomingTodosConvex />;
}
