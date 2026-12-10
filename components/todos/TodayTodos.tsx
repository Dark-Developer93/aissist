"use client";

import { Dot } from "lucide-react";
import { useQuery } from "convex/react";

import { api } from "@/convex/_generated/api";
import AddTaskEmptyCta from "@/components/add-tasks/AddTaskEmptyCta";
import AddTaskWrapper from "@/components/add-tasks/AddTaskWrapper";
import PlanMyDay from "@/components/smart/PlanMyDay";
import Todos from "@/components/todos/Todos";
import { PageHeader } from "@/components/ui/page-header";
import { formatDate } from "@/utils";
import Loading from "@/components/loading/Loading";
import { isNeonDataBackend } from "@/lib/data/backend";
import {
  useNeonOverdueTodos,
  useNeonTodayTodos,
  useNeonTodos,
} from "@/lib/query/hooks";

const TodayTodos = () => {
  const neon = isNeonDataBackend();
  const tzOffsetMinutes = new Date().getTimezoneOffset();
  const todos = useQuery(api.queries.todos.get);
  const todayTodos = useQuery(api.queries.todos.todayTodos, {
    tzOffsetMinutes,
  });
  const overdueTodos = useQuery(api.queries.todos.overdueTodos, {
    tzOffsetMinutes,
  });

  const neonAll = useNeonTodos(neon);
  const neonToday = useNeonTodayTodos(tzOffsetMinutes, neon);
  const neonOverdue = useNeonOverdueTodos(tzOffsetMinutes, neon);

  const all = neon ? neonAll.data : todos;
  const today = neon ? neonToday.data : todayTodos;
  const overdue = neon ? neonOverdue.data : overdueTodos;

  if (all === undefined || today === undefined || overdue === undefined) {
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
      {overdue.length > 0 ? (
        <section className="space-y-2">
          <h2 className="font-display text-sm font-semibold text-red-700 dark:text-red-300">
            Overdue
          </h2>
          <div className="surface-paper px-3 sm:px-4">
            <Todos items={overdue} />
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
          <div className="border-b border-brand-ink/5 py-2">
            <AddTaskWrapper dueToday />
          </div>
          {today.length === 0 ? (
            <div className="flex flex-col items-center px-1 py-8 text-center">
              <p className="text-sm text-brand-muted">
                Nothing scheduled for today yet. Plan your day or add a task.
              </p>
              <AddTaskEmptyCta options={{ dueToday: true }} />
            </div>
          ) : (
            <Todos items={today} />
          )}
        </div>
      </section>
    </div>
  );
};
export default TodayTodos;
