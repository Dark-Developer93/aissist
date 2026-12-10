"use client";

import { format } from "date-fns";

import { Button } from "@/components/ui/button";
import { getPriorityLabel } from "@/utils";

export interface QuickAddPreviewData {
  title: string;
  dueDate: number | null;
  priority: number | null;
  projectId: string | null;
  projectName: string | null;
  labelId: string | null;
  labelName: string | null;
  projects: { id: string; name: string }[];
  labels: { id: string; name: string }[];
}

export default function QuickAddPreview({
  data,
  onConfirm,
  onCancel,
  confirming,
}: {
  data: QuickAddPreviewData;
  onConfirm: () => void;
  onCancel: () => void;
  confirming?: boolean;
}) {
  const projectName =
    data.projectName ||
    data.projects.find((p) => p.id === data.projectId)?.name ||
    "Default";
  const labelName =
    data.labelName ||
    data.labels.find((l) => l.id === data.labelId)?.name ||
    "Default";

  return (
    <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 space-y-2">
      <p className="text-xs font-medium text-primary">Confirm quick add</p>
      <p className="font-semibold text-base break-words">
        {data.title || "(empty title)"}
      </p>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm text-foreground/80">
        <div>
          <dt className="text-[11px] text-muted-foreground">Due</dt>
          <dd>
            {data.dueDate
              ? format(new Date(data.dueDate), "MMM d, yyyy · h:mm a")
              : "Not set"}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] text-muted-foreground">Priority</dt>
          <dd>
            {data.priority != null ? getPriorityLabel(data.priority) : "Medium"}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] text-muted-foreground">Project</dt>
          <dd className="truncate">{projectName}</dd>
        </div>
        <div>
          <dt className="text-[11px] text-muted-foreground">Label</dt>
          <dd className="truncate">{labelName}</dd>
        </div>
      </dl>
      <div className="flex flex-wrap justify-end gap-2 pt-1">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onCancel}
          disabled={confirming}
        >
          Edit
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={onConfirm}
          disabled={confirming || !data.title.trim()}
        >
          {confirming ? "Adding…" : "Add task"}
        </Button>
      </div>
    </div>
  );
}
