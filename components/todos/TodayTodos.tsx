"use client";

import { Dot } from "lucide-react";
import { useQuery } from "convex/react";

import { api } from "@/convex/_generated/api";
import AddTaskWrapper from "@/components/add-tasks/AddTaskWrapper";
import PlanMyDay from "@/components/smart/PlanMyDay";
import Todos from "@/components/todos/Todos";
import { PageHeader } from "@/components/ui/page-header";
import { formatDate } from "@/utils";
import Loading from "@/components/loading/Loading";

const TodayTodos = () => {
  const tzOffsetMinutes = new Date().getTimezoneOffset();
  const todos = useQuery(api.queries.todos.get);
  const todayTodos = useQuery(api.queries.todos.todayTodos, {
    tzOffsetMinutes,
  });
  const overdueTodos = useQuery(api.queries.todos.overdueTodos, {
    tzOffsetMinutes,
  });

  if (
    todos === undefined ||
    todayTodos === undefined ||
    overdueTodos === undefined
  ) {
    return <Loading />;
  }
  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Focus"
        title="Today"
        description={`${formatDate(new Date())} · ${formatDate(new Date(), "weekday")}`}
      />
      <PlanMyDay />
      {overdueTodos.length > 0 ? (
        <section className="space-y-2">
          <h2 className="font-display text-sm font-semibold text-red-700 dark:text-red-300">
            Overdue
          </h2>
          <div className="surface-paper px-3 sm:px-4">
            <Todos items={overdueTodos} />
          </div>
        </section>
      ) : null}
      <section className="space-y-2">
        <p className="flex items-center gap-1 font-display text-sm font-semibold text-brand-ink">
          {formatDate(new Date())}
          <Dot className="h-4 w-4 text-brand-muted" aria-hidden />
          Today
          <Dot className="h-4 w-4 text-brand-muted" aria-hidden />
          {formatDate(new Date(), "weekday")}
        </p>
        <div className="surface-paper px-3 sm:px-4">
          {todayTodos.length === 0 ? (
            <p className="px-1 py-8 text-center text-sm text-brand-muted">
              Nothing scheduled for today yet. Plan your day or add a task.
            </p>
          ) : (
            <Todos items={todayTodos} />
          )}
          <div className="border-t border-brand-ink/5 py-2">
            <AddTaskWrapper />
          </div>
        </div>
      </section>
    </div>
  );
};
export default TodayTodos;
