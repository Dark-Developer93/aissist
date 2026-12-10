"use client";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import Todos from "@/components/todos/Todos";
import Loading from "@/components/loading/Loading";
import AddTaskEmptyCta from "@/components/add-tasks/AddTaskEmptyCta";
import AddTaskWrapper from "@/components/add-tasks/AddTaskWrapper";
import CompletedTodos from "@/components/todos/CompletedTodos";
import SuggestMissingTasks from "@/components/add-tasks/SuggestMissingTasks";
import DeleteProject from "@/components/projects/DeleteProject";
import { PageHeader } from "@/components/ui/page-header";
import { buildNestedPageCrumbs } from "@/lib/navigation/taskOrigin";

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
        breadcrumbs={buildNestedPageCrumbs({
          parent: { label: "Projects", href: "/loggedin/projects" },
          current: project?.name ?? "Project",
        })}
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
        <div className="border-b border-brand-ink/5 py-2">
          <AddTaskWrapper projectId={projectId} />
        </div>
        {inCompleteTodosByProject.length === 0 ? (
          <div className="flex flex-col items-center px-1 py-8 text-center">
            <p className="text-sm text-brand-muted">
              No open tasks in this project.
            </p>
            <AddTaskEmptyCta options={{ projectId }} />
          </div>
        ) : (
          <Todos items={inCompleteTodosByProject} />
        )}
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
