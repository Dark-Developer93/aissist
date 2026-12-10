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
import { isNeonDataBackend } from "@/lib/data/backend";
import { useNeonProject, useNeonTodosByProject } from "@/lib/query/hooks";

export default function ProjectTodos({
  projectId,
}: {
  projectId: Id<"projects"> | string;
}) {
  const neon = isNeonDataBackend();
  const convexId = projectId as Id<"projects">;

  const inCompleteTodosByProject = useQuery(
    api.queries.todos.getInCompleteTodosByProjectId,
    neon ? "skip" : { projectId: convexId },
  );

  const completedTodosByProject = useQuery(
    api.queries.todos.getCompletedTodosByProjectId,
    neon ? "skip" : { projectId: convexId },
  );

  const project = useQuery(
    api.queries.projects.getProjectByProjectId,
    neon ? "skip" : { projectId: convexId },
  );

  const neonProject = useNeonProject(String(projectId), neon);
  const neonIncomplete = useNeonTodosByProject(
    String(projectId),
    "incomplete",
    neon,
  );
  const neonCompleted = useNeonTodosByProject(
    String(projectId),
    "completed",
    neon,
  );

  const resolvedProject = neon ? neonProject.data : project;
  const incomplete = neon ? neonIncomplete.data : inCompleteTodosByProject;
  const completed = neon ? neonCompleted.data : completedTodosByProject;

  if (
    resolvedProject === undefined ||
    incomplete === undefined ||
    completed === undefined
  ) {
    return <Loading />;
  }

  return (
    <div className="space-y-4">
      <PageHeader
        breadcrumbs={buildNestedPageCrumbs({
          parent: { label: "Projects", href: "/loggedin/projects" },
          current: resolvedProject?.name ?? "Project",
        })}
        eyebrow="Project"
        title={resolvedProject?.name ?? "Project"}
        actions={
          <>
            <SuggestMissingTasks projectId={convexId} />
            <DeleteProject projectId={convexId} />
          </>
        }
      />
      <div className="surface-paper px-3 sm:px-4">
        <div className="border-b border-brand-ink/5 py-2">
          <AddTaskWrapper projectId={convexId} />
        </div>
        {incomplete.length === 0 ? (
          <div className="flex flex-col items-center px-1 py-8 text-center">
            <p className="text-sm text-brand-muted">
              No open tasks in this project.
            </p>
            <AddTaskEmptyCta options={{ projectId: convexId }} />
          </div>
        ) : (
          <Todos items={incomplete} />
        )}
        {completed.length > 0 ? (
          <div className="border-t border-brand-ink/5">
            <Todos items={completed} />
          </div>
        ) : null}
        <div className="pb-3 pt-1">
          <CompletedTodos totalTodos={completed.length} />
        </div>
      </div>
    </div>
  );
}
