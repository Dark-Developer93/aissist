"use client";

import { Plus } from "lucide-react";

import { cn } from "@/lib/utils";
import { useAddTask } from "./AddTaskProvider";

/**
 * Accent "+ Add task" control for the desktop sidebar and mobile drawer.
 */
export default function AddTaskNavButton({
  className,
  onAfterClick,
}: {
  className?: string;
  /** e.g. close the mobile sheet after opening the dialog. */
  onAfterClick?: () => void;
}) {
  const { openAddTask } = useAddTask();

  return (
    <button
      type="button"
      onClick={() => {
        openAddTask();
        onAfterClick?.();
      }}
      aria-keyshortcuts="Q"
      className={cn(
        "group mb-3 flex w-full items-center justify-between gap-2 rounded-xl bg-brand-accent px-3 py-2.5 text-left text-sm font-semibold text-brand-ink shadow-soft transition hover:bg-brand-accentLight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ink focus-visible:ring-offset-2 focus-visible:ring-offset-brand-paper",
        className,
      )}
    >
      <span className="flex items-center gap-2">
        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-brand-ink/10">
          <Plus className="h-4 w-4" aria-hidden />
        </span>
        Add task
      </span>
      <kbd className="rounded border border-brand-ink/20 bg-brand-paper/80 px-1.5 font-mono text-[10px] font-medium text-brand-ink/80">
        Q
      </kbd>
    </button>
  );
}
