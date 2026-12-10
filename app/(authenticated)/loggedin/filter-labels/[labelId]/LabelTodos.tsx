"use client";

import { useQuery } from "convex/react";

import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import Todos from "@/components/todos/Todos";
import Loading from "@/components/loading/Loading";
import AddTaskWrapper from "@/components/add-tasks/AddTaskWrapper";
import CompletedTodos from "@/components/todos/CompletedTodos";
import DeleteLabel from "@/components/labels/DeleteLabel";
import RenameLabel from "@/components/labels/RenameLabel";
import { PageHeader } from "@/components/ui/page-header";
import { buildNestedPageCrumbs } from "@/lib/navigation/taskOrigin";

export default function LabelTodos({ labelId }: { labelId: Id<"labels"> }) {
  const inCompleteTodosByLabel = useQuery(
    api.queries.todos.getInCompleteTodosByLabelId,
    { labelId },
  );

  const completedTodosByLabel = useQuery(
    api.queries.todos.getCompletedTodosByLabelId,
    { labelId },
  );

  const label = useQuery(api.queries.labels.getLabelByLabelId, { labelId });

  if (
    label === undefined ||
    inCompleteTodosByLabel === undefined ||
    completedTodosByLabel === undefined
  ) {
    return <Loading />;
  }

  if (label === null) {
    return (
      <div className="space-y-2 py-10 text-center">
        <h1 className="font-display text-2xl font-semibold text-brand-ink">
          Label not found
        </h1>
        <p className="text-sm text-brand-muted">
          This label may have been deleted or you do not have access.
        </p>
      </div>
    );
  }

  const canManage = label.type === "user";

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumbs={buildNestedPageCrumbs({
          parent: {
            label: "Filters & Labels",
            href: "/loggedin/filter-labels",
          },
          current: label.name,
        })}
        eyebrow="Label"
        title={label.name}
        actions={
          canManage ? (
            <>
              <RenameLabel labelId={labelId} currentName={label.name} />
              <DeleteLabel labelId={labelId} />
            </>
          ) : null
        }
      />
      <div className="surface-paper px-3 sm:px-4">
        {inCompleteTodosByLabel.length === 0 ? (
          <p className="px-1 py-8 text-center text-sm text-brand-muted">
            No open tasks with this label.
          </p>
        ) : (
          <Todos items={inCompleteTodosByLabel} />
        )}
        <div className="border-t border-brand-ink/5 py-2">
          <AddTaskWrapper labelId={labelId} />
        </div>
        {completedTodosByLabel.length > 0 ? (
          <div className="border-t border-brand-ink/5">
            <Todos items={completedTodosByLabel} />
          </div>
        ) : null}
        <div className="pb-3 pt-1">
          <CompletedTodos totalTodos={completedTodosByLabel.length} />
        </div>
      </div>
    </div>
  );
}
