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
import type { ProjectDto, TodoDto } from "@/lib/data/types";
import { useNeonProject, useNeonTodosByProject } from "@/lib/query/hooks";
import type { Doc } from "@/convex/_generated/dataModel";

type ProjectItem = Doc<"projects"> | ProjectDto;
type TodoItem = Doc<"todos"> | TodoDto;

function ProjectTodosView({
  projectId,
  project,
  incomplete,
  completed,
}: {
  projectId: string;
  project: ProjectItem | null | undefined;
  incomplete: TodoItem[] | undefined;
  completed: TodoItem[] | undefined;
}) {
  if (
    project === undefined ||
    incomplete === undefined ||
    completed === undefined
  ) {
    return <Loading />;
  }

  const convexId = projectId as Id<"projects">;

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

function ProjectTodosConvex({ projectId }: { projectId: Id<"projects"> }) {
  const inCompleteTodosByProject = useQuery(
    api.queries.todos.getInCompleteTodosByProjectId,
    { projectId },
  );
  const completedTodosByProject = useQuery(
    api.queries.todos.getCompletedTodosByProjectId,
    { projectId },
  );
  const project = useQuery(api.queries.projects.getProjectByProjectId, {
    projectId,
  });

  return (
    <ProjectTodosView
      projectId={projectId}
      project={project}
      incomplete={inCompleteTodosByProject}
      completed={completedTodosByProject}
    />
  );
}

function ProjectTodosNeon({ projectId }: { projectId: string }) {
  const neonProject = useNeonProject(projectId);
  const neonIncomplete = useNeonTodosByProject(projectId, "incomplete");
  const neonCompleted = useNeonTodosByProject(projectId, "completed");

  return (
    <ProjectTodosView
      projectId={projectId}
      project={neonProject.data}
      incomplete={neonIncomplete.data}
      completed={neonCompleted.data}
    />
  );
}

export default function ProjectTodos({
  projectId,
}: {
  projectId: Id<"projects"> | string;
}) {
  if (isNeonDataBackend()) {
    return <ProjectTodosNeon projectId={String(projectId)} />;
  }
  return <ProjectTodosConvex projectId={projectId as Id<"projects">} />;
}
