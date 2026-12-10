"use client";

import { useQuery } from "convex/react";

import { api } from "@/convex/_generated/api";
import { PageHeader } from "@/components/ui/page-header";
import AddTaskEmptyCta from "@/components/add-tasks/AddTaskEmptyCta";
import { isNeonDataBackend } from "@/lib/data/backend";
import {
  useNeonCompletedTodos,
  useNeonIncompleteTodos,
  useNeonTodos,
  useNeonTotalTodos,
} from "@/lib/query/hooks";
import AddTaskWrapper from "../add-tasks/AddTaskWrapper";
import CompletedTodos from "./CompletedTodos";
import Todos from "./Todos";
import Loading from "../loading/Loading";

const TodoList = () => {
  const neon = isNeonDataBackend();
  const todos = useQuery(api.queries.todos.get);
  const completedTodos = useQuery(api.queries.todos.completedTodos);
  const inCompleteTodos = useQuery(api.queries.todos.inCompleteTodos);
  const totalTodos = useQuery(api.queries.todos.totalTodos);

  const neonTodos = useNeonTodos(neon);
  const neonCompleted = useNeonCompletedTodos(neon);
  const neonIncomplete = useNeonIncompleteTodos(neon);
  const neonTotal = useNeonTotalTodos(neon);

  const incomplete = neon ? neonIncomplete.data : inCompleteTodos;
  const completed = neon ? neonCompleted.data : completedTodos;
  const total = neon ? neonTotal.data : totalTodos;
  const all = neon ? neonTodos.data : todos;

  if (
    all === undefined ||
    completed === undefined ||
    incomplete === undefined ||
    total === undefined
  ) {
    return <Loading />;
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Tasks"
        title="Inbox"
        description={
          incomplete.length === 0
            ? "Nothing waiting — capture the next thing on your mind."
            : `${incomplete.length} open · ${total} done`
        }
      />
      <div className="surface-paper px-3 py-1 sm:px-4">
        <div className="border-b border-brand-ink/5 py-2">
          <AddTaskWrapper />
        </div>
        {incomplete.length === 0 ? (
          <div className="flex flex-col items-center px-1 py-8 text-center">
            <p className="text-sm text-brand-muted">
              Your inbox is clear. Add a task to get started.
            </p>
            <AddTaskEmptyCta />
          </div>
        ) : (
          <div className="flex flex-col">
            <Todos items={incomplete} />
          </div>
        )}
        {completed.length > 0 ? (
          <div className="flex flex-col border-t border-brand-ink/5">
            <Todos items={completed} />
          </div>
        ) : null}
        <div className="pb-3 pt-1">
          <CompletedTodos totalTodos={total} />
        </div>
      </div>
    </div>
  );
};
export default TodoList;
