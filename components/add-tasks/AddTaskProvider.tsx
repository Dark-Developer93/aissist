"use client";

import {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { usePathname } from "next/navigation";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AddTaskOpenOptions,
  getDefaultAddContext,
  isAddTaskShortcutKey,
  shouldIgnoreAddShortcut,
} from "@/lib/add-task/defaults";
import { Id } from "@/convex/_generated/dataModel";
import AddTaskInline from "./AddTaskInline";

type AddTaskContextValue = {
  isOpen: boolean;
  openAddTask: (options?: AddTaskOpenOptions) => void;
  closeAddTask: () => void;
  assistantOpen: boolean;
  setAssistantOpen: (open: boolean) => void;
};

const AddTaskContext = createContext<AddTaskContextValue | null>(null);

export function useAddTask() {
  const value = useContext(AddTaskContext);
  if (!value) {
    throw new Error("useAddTask must be used within AddTaskProvider");
  }
  return value;
}

/** Safe for chrome that may render outside the provider during tests. */
export function useOptionalAddTask() {
  return useContext(AddTaskContext);
}

export function AddTaskProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname() || "/loggedin";
  const [isOpen, setIsOpen] = useState(false);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [options, setOptions] = useState<AddTaskOpenOptions>({});

  const openAddTask = useCallback(
    (next?: AddTaskOpenOptions) => {
      const fromRoute = getDefaultAddContext(pathname);
      setOptions({ ...fromRoute, ...next });
      setIsOpen(true);
    },
    [pathname],
  );

  const closeAddTask = useCallback(() => {
    setIsOpen(false);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!isAddTaskShortcutKey(event.key)) return;
      if (shouldIgnoreAddShortcut(event)) return;
      if (isOpen) return;
      event.preventDefault();
      openAddTask();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, openAddTask]);

  const value = useMemo(
    () => ({
      isOpen,
      openAddTask,
      closeAddTask,
      assistantOpen,
      setAssistantOpen,
    }),
    [isOpen, openAddTask, closeAddTask, assistantOpen],
  );

  return (
    <AddTaskContext.Provider value={value}>
      {children}
      <Dialog open={isOpen} onOpenChange={(open) => !open && closeAddTask()}>
        <DialogContent
          hideCloseButton
          className="max-h-[90vh] w-[calc(100%-1.5rem)] gap-0 overflow-y-auto border-brand-ink/10 bg-brand-paper p-5 text-brand-ink shadow-lift sm:max-w-xl"
        >
          <DialogHeader className="sr-only">
            <DialogTitle>Add task</DialogTitle>
            <DialogDescription>
              Create a new task. Use Smart add for natural-language details.
            </DialogDescription>
          </DialogHeader>
          {isOpen ? (
            <AddTaskInline
              setShowAddTask={(show) => {
                const next = typeof show === "function" ? show(true) : show;
                if (!next) closeAddTask();
              }}
              projectId={options.projectId as Id<"projects"> | undefined}
              initialTaskName={options.taskName}
              dueToday={options.dueToday}
              autoFocus
              variant="dialog"
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </AddTaskContext.Provider>
  );
}
