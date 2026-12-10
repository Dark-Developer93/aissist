"use client";

import { Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { getPriorityLabel } from "@/utils";

export interface MetaSuggestionView {
  projectId: string | null;
  labelId: string | null;
  priority: number | null;
  projectName?: string | null;
  labelName?: string | null;
  support: number;
}

export default function MetaSuggestions({
  suggestion,
  onApply,
  onDismiss,
}: {
  suggestion: MetaSuggestionView;
  onApply: () => void;
  onDismiss: () => void;
}) {
  if (
    !suggestion.projectId &&
    !suggestion.labelId &&
    suggestion.priority == null
  ) {
    return null;
  }

  const bits: string[] = [];
  if (suggestion.projectName) bits.push(suggestion.projectName);
  if (suggestion.labelName) bits.push(suggestion.labelName);
  if (suggestion.priority != null) {
    bits.push(getPriorityLabel(suggestion.priority));
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-dashed border-brand-accent/40 bg-brand-accent/5 px-3 py-2 text-sm sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-2">
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-brand-accentDark" />
        <p className="truncate text-brand-muted">
          Suggested from similar tasks:{" "}
          <span className="font-medium text-brand-ink">{bits.join(" · ")}</span>
        </p>
      </div>
      <div className="flex shrink-0 gap-2 self-end sm:self-auto">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onDismiss}
          className="text-brand-muted"
        >
          Dismiss
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onApply}
          className="border-brand-ink/15"
        >
          Apply
        </Button>
      </div>
    </div>
  );
}
