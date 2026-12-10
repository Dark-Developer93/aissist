"use client";

import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { AddTaskOpenOptions } from "@/lib/add-task/defaults";
import { useAddTask } from "./AddTaskProvider";

/** Empty-state primary action that opens the shared add dialog. */
export default function AddTaskEmptyCta({
  label = "Add task",
  options,
  className,
}: {
  label?: string;
  options?: AddTaskOpenOptions;
  className?: string;
}) {
  const { openAddTask } = useAddTask();

  return (
    <Button
      type="button"
      onClick={() => openAddTask(options)}
      className={
        className ??
        "mt-3 gap-2 bg-brand-accent text-brand-ink hover:bg-brand-accentLight"
      }
    >
      <Plus className="h-4 w-4" aria-hidden />
      {label}
    </Button>
  );
}
