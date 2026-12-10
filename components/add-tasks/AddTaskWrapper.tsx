"use client";

import { useState } from "react";
import { Plus } from "lucide-react";

import { Doc, Id } from "@/convex/_generated/dataModel";
import AddTaskInline from "./AddTaskInline";

/**
 * Always-visible top-of-list add bar. Collapsed shows "+ Add a task…";
 * expanded mounts the full inline form in place.
 */
const AddTaskWrapper = ({
  parentTask,
  projectId,
  dueToday = false,
}: {
  parentTask?: Doc<"todos">;
  projectId?: Id<"projects">;
  dueToday?: boolean;
}) => {
  const [showAddTask, setShowAddTask] = useState(false);
  const isSubTask = Boolean(parentTask?._id);

  if (showAddTask) {
    return (
      <AddTaskInline
        setShowAddTask={setShowAddTask}
        parentTask={parentTask}
        projectId={projectId}
        dueToday={dueToday && !isSubTask}
        autoFocus
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => setShowAddTask(true)}
      className="group flex w-full items-center gap-2 rounded-xl border border-dashed border-brand-ink/15 bg-brand-cream/50 px-3 py-2.5 text-left transition-colors hover:border-brand-accent/50 hover:bg-brand-accent/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
      aria-label={isSubTask ? "Add sub-task" : "Add a task"}
    >
      <span className="flex h-6 w-6 items-center justify-center rounded-md bg-brand-accent/25 text-brand-accentDark transition-colors group-hover:bg-brand-accent group-hover:text-brand-ink">
        <Plus className="h-4 w-4" aria-hidden />
      </span>
      <span className="text-sm font-medium text-brand-muted transition-colors group-hover:text-brand-ink">
        {isSubTask ? "Add sub-task" : "Add a task…"}
      </span>
    </button>
  );
};

export default AddTaskWrapper;
