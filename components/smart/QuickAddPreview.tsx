"use client";

import { Button } from "@/components/ui/button";
import { formatDueDateTime, getPriorityLabel } from "@/utils";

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
    <div className="space-y-2 rounded-xl border border-brand-accent/40 bg-brand-accent/10 p-3">
      <p className="font-mono text-[11px] font-medium uppercase tracking-wide text-brand-accentDark">
        Confirm quick add
      </p>
      <p className="break-words font-display text-base font-semibold text-brand-ink">
        {data.title || "(empty title)"}
      </p>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-sm text-brand-ink/80">
        <div>
          <dt className="text-[11px] text-brand-muted">Due</dt>
          <dd>{data.dueDate ? formatDueDateTime(data.dueDate) : "Not set"}</dd>
        </div>
        <div>
          <dt className="text-[11px] text-brand-muted">Priority</dt>
          <dd>
            {data.priority != null ? getPriorityLabel(data.priority) : "Medium"}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] text-brand-muted">Project</dt>
          <dd className="truncate">{projectName}</dd>
        </div>
        <div>
          <dt className="text-[11px] text-brand-muted">Label</dt>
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
          className="border-brand-ink/15"
        >
          Edit
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={onConfirm}
          disabled={confirming || !data.title.trim()}
          className="bg-brand-ink text-brand-cream hover:bg-brand-ink/90"
        >
          {confirming ? "Adding…" : "Add task"}
        </Button>
      </div>
    </div>
  );
}
