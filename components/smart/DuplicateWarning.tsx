"use client";

import { AlertTriangle } from "lucide-react";

import { Button } from "@/components/ui/button";

export interface DuplicateMatch {
  id: string;
  title: string;
  score: number;
}

export default function DuplicateWarning({
  severity,
  matches,
  onDismiss,
  onAddAnyway,
}: {
  severity: "similar" | "likely";
  matches: DuplicateMatch[];
  onDismiss: () => void;
  onAddAnyway: () => void;
}) {
  const top = matches[0];
  if (!top) return null;

  return (
    <div
      className="space-y-2 rounded-xl border border-brand-accent/50 bg-brand-accent/10 p-3 text-sm text-brand-ink"
      role="alert"
    >
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-brand-accentDark" />
        <div>
          <p className="font-medium">
            {severity === "likely"
              ? "This looks like a duplicate"
              : "Similar task found"}
          </p>
          <p className="text-brand-muted">
            “{top.title}” ({Math.round(top.score * 100)}% similar)
            {matches.length > 1 ? ` · +${matches.length - 1} more` : ""}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onDismiss}
          className="border-brand-ink/15"
        >
          Cancel
        </Button>
        <Button
          type="button"
          size="sm"
          onClick={onAddAnyway}
          className="bg-brand-ink text-brand-cream hover:bg-brand-ink/90"
        >
          Add anyway
        </Button>
      </div>
    </div>
  );
}
