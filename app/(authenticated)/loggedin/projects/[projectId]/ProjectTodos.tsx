"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import Todos from "@/components/todos/Todos";
import Loading from "@/components/loading/Loading";
import AddTaskWrapper from "@/components/add-tasks/AddTaskWrapper";
import CompletedTodos from "@/components/todos/CompletedTodos";
import SuggestMissingTasks from "@/components/add-tasks/SuggestMissingTasks";
import DeleteProject from "@/components/projects/DeleteProject";
import { PageHeader } from "@/components/ui/page-header";

export default function ProjectTodos({
  projectId,
}: {
  projectId: Id<"projects">;
}) {
  const inCompleteTodosByProject = useQuery(
    api.queries.todos.getInCompleteTodosByProjectId,
    {
      projectId,
    },
  );

  const completedTodosByProject = useQuery(
    api.queries.todos.getCompletedTodosByProjectId,
    {
      projectId,
    },
  );

  const project = useQuery(api.queries.projects.getProjectByProjectId, {
    projectId,
  });

  if (
    project === undefined ||
    inCompleteTodosByProject === undefined ||
    completedTodosByProject === undefined
  ) {
    return <Loading />;
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Project"
        title={project?.name ?? "Project"}
        actions={
          <>
            <SuggestMissingTasks projectId={projectId} />
            <DeleteProject projectId={projectId} />
          </>
        }
      />
      <div className="surface-paper px-3 sm:px-4">
        {inCompleteTodosByProject.length === 0 ? (
          <p className="px-1 py-8 text-center text-sm text-brand-muted">
            No open tasks in this project.
          </p>
        ) : (
          <Todos items={inCompleteTodosByProject} />
        )}
        <div className="border-t border-brand-ink/5 py-2">
          <AddTaskWrapper projectId={projectId} />
        </div>
        {completedTodosByProject.length > 0 ? (
          <div className="border-t border-brand-ink/5">
            <Todos items={completedTodosByProject} />
          </div>
        ) : null}
        <div className="pb-3 pt-1">
          <CompletedTodos totalTodos={completedTodosByProject.length} />
        </div>
      </div>
    </div>
  );
}
