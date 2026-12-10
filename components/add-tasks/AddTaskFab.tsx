"use client";

import { Plus } from "lucide-react";

import { useAddTask } from "./AddTaskProvider";

/**
 * Mobile floating add button (bottom-left). Hidden while the add dialog or
 * Ask AI sheet is open, and hidden on md+ where the sidebar button exists.
 */
export default function AddTaskFab() {
  const { openAddTask, isOpen, assistantOpen } = useAddTask();

  if (isOpen || assistantOpen) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={() => openAddTask()}
      aria-label="Add task"
      className="fixed bottom-4 left-4 z-40 flex h-12 w-12 items-center justify-center rounded-full bg-brand-accent text-brand-ink shadow-lift transition hover:bg-brand-accentLight focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-ink focus-visible:ring-offset-2 focus-visible:ring-offset-brand-cream md:hidden sm:bottom-6 sm:left-6"
    >
      <Plus className="h-6 w-6" aria-hidden />
    </button>
  );
}
