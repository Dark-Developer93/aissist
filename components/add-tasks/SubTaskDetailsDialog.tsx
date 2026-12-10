"use client";

import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { useQuery } from "convex/react";

import { api } from "@/convex/_generated/api";
import { Doc } from "@/convex/_generated/dataModel";
import AppBreadcrumb from "@/components/nav/AppBreadcrumb";
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  buildTaskDetailCrumbs,
  getTaskDialogOrigin,
} from "@/lib/navigation/taskOrigin";
import { formatDueDateTime, getPriorityLabel } from "@/utils";

/**
 * Lightweight details surface for a sub-task, with breadcrumbs:
 * Origin › Parent task › Project. Parent crumb closes this nested dialog.
 */
export default function SubTaskDetailsDialog({
  subtask,
  parent,
}: {
  subtask: Doc<"subTodos">;
  parent: Doc<"todos">;
}) {
  const pathname = usePathname() || "/loggedin";
  const project = useQuery(api.queries.projects.getProjectByProjectId, {
    projectId: subtask.projectId,
  });
  const label = useQuery(api.queries.labels.getLabelByLabelId, {
    labelId: subtask.labelId,
  });

  const origin = getTaskDialogOrigin(pathname, {
    projectName: project?.name,
    labelName: label?.name,
  });
  const crumbs = buildTaskDetailCrumbs({
    origin,
    parent: { id: parent._id, name: parent.taskName },
    project: project
      ? { id: project._id, name: project.name }
      : { id: subtask.projectId, name: "Project" },
  });

  return (
    <DialogContent
      hideCloseButton
      className="flex max-h-[min(90vh,28rem)] w-[calc(100%-1.5rem)] flex-col gap-0 overflow-hidden border-brand-ink/10 bg-brand-paper p-0 text-brand-ink shadow-lift sm:max-w-lg"
    >
      <DialogHeader className="shrink-0 space-y-2 border-b border-brand-ink/10 px-4 py-3 text-left sm:px-5">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1 space-y-2">
            <AppBreadcrumb crumbs={crumbs} inDialog />
            <DialogTitle className="font-display text-lg font-semibold leading-snug tracking-tight text-brand-ink">
              {subtask.taskName}
            </DialogTitle>
            <DialogDescription className="sr-only">
              Sub-task details for {subtask.taskName}.
            </DialogDescription>
          </div>
          <DialogClose
            type="button"
            aria-label="Close"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-brand-muted transition-colors hover:bg-brand-ink/5 hover:text-brand-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
          >
            <X className="h-4 w-4" aria-hidden />
          </DialogClose>
        </div>
      </DialogHeader>
      <div className="space-y-3 overflow-y-auto p-4 sm:p-5">
        <p className="text-sm leading-relaxed text-brand-muted">
          {subtask.description || "No description"}
        </p>
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-brand-muted">Due</dt>
            <dd className="font-mono text-brand-ink">
              {formatDueDateTime(subtask.dueDate)}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-brand-muted">Priority</dt>
            <dd className="text-brand-ink">
              {getPriorityLabel(subtask.priority)}
            </dd>
          </div>
        </dl>
      </div>
    </DialogContent>
  );
}
