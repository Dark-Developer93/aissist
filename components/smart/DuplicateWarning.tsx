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
      className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 space-y-2"
      role="alert"
    >
      <div className="flex items-start gap-2">
        <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0 text-amber-700" />
        <div>
          <p className="font-medium">
            {severity === "likely"
              ? "This looks like a duplicate"
              : "Similar task found"}
          </p>
          <p className="text-amber-900/80">
            “{top.title}” ({Math.round(top.score * 100)}% similar)
            {matches.length > 1 ? ` · +${matches.length - 1} more` : ""}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onDismiss}>
          Cancel
        </Button>
        <Button type="button" size="sm" onClick={onAddAnyway}>
          Add anyway
        </Button>
      </div>
    </div>
  );
}
