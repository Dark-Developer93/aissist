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
    <div className="flex flex-col sm:flex-row sm:items-center gap-2 rounded-lg border border-dashed border-foreground/20 bg-muted/40 px-3 py-2 text-sm">
      <div className="flex items-start gap-2 flex-1 min-w-0">
        <Sparkles className="h-4 w-4 text-primary shrink-0 mt-0.5" />
        <p className="text-foreground/80 truncate">
          Suggested from similar tasks:{" "}
          <span className="font-medium text-foreground">
            {bits.join(" · ")}
          </span>
        </p>
      </div>
      <div className="flex gap-2 self-end sm:self-auto shrink-0">
        <Button type="button" variant="ghost" size="sm" onClick={onDismiss}>
          Dismiss
        </Button>
        <Button type="button" size="sm" variant="outline" onClick={onApply}>
          Apply
        </Button>
      </div>
    </div>
  );
}
