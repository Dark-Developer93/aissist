"use client";

import { useQuery } from "convex/react";

import { api } from "@/convex/_generated/api";
import { PageHeader } from "@/components/ui/page-header";
import AddTaskEmptyCta from "@/components/add-tasks/AddTaskEmptyCta";
import AddTaskWrapper from "../add-tasks/AddTaskWrapper";
import CompletedTodos from "./CompletedTodos";
import Todos from "./Todos";
import Loading from "../loading/Loading";

const TodoList = () => {
  const todos = useQuery(api.queries.todos.get);
  const completedTodos = useQuery(api.queries.todos.completedTodos);
  const inCompleteTodos = useQuery(api.queries.todos.inCompleteTodos);
  const totalTodos = useQuery(api.queries.todos.totalTodos);

  // In COnvex if the query is loading returns `undefined`. https://github.com/get-convex/convex-js/blob/7003484b984c9ef35427637926ebd0ba1097a346/src/react/client.ts#L571
  if (
    todos === undefined ||
    completedTodos === undefined ||
    inCompleteTodos === undefined ||
    totalTodos === undefined
  ) {
    return <Loading />;
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Tasks"
        title="Inbox"
        description={
          inCompleteTodos.length === 0
            ? "Nothing waiting — capture the next thing on your mind."
            : `${inCompleteTodos.length} open · ${totalTodos} done`
        }
      />
      <div className="surface-paper px-3 py-1 sm:px-4">
        <div className="border-b border-brand-ink/5 py-2">
          <AddTaskWrapper />
        </div>
        {inCompleteTodos.length === 0 ? (
          <div className="flex flex-col items-center px-1 py-8 text-center">
            <p className="text-sm text-brand-muted">
              Your inbox is clear. Add a task to get started.
            </p>
            <AddTaskEmptyCta />
          </div>
        ) : (
          <div className="flex flex-col">
            <Todos items={inCompleteTodos} />
          </div>
        )}
        {completedTodos.length > 0 ? (
          <div className="flex flex-col border-t border-brand-ink/5">
            <Todos items={completedTodos} />
          </div>
        ) : null}
        <div className="pb-3 pt-1">
          <CompletedTodos totalTodos={totalTodos} />
        </div>
      </div>
    </div>
  );
};
export default TodoList;
