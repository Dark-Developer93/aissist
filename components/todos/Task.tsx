import { ReactNode, useState } from "react";
import { Calendar, GitBranch, Loader2, Trash2 } from "lucide-react";
import clsx from "clsx";

import { Doc } from "@/convex/_generated/dataModel";
import { formatDueDateTime, getPriorityLabel, hasLocalTime } from "@/utils";
import { Checkbox } from "../ui/checkbox";
import { Dialog, DialogTrigger } from "../ui/dialog";
import { Button } from "../ui/button";
import ConfirmationDialog from "../confirmation-dialog/ConfirmationDialog";

interface TodoProps {
  data: Doc<"todos"> | Doc<"subTodos">;
  isCompleted: boolean;
  handleOnChange?: () => void;
  showDetails?: boolean;
  isLoading?: boolean;
  isoverdue?: boolean;
  onConfirm?: () => void;
  /**
   * Dialog content shown when the task is opened (e.g. AddTaskDialog). It
   * is passed in rather than imported to avoid a Task <-> AddTaskDialog
   * import cycle, and only mounted while open so a long list doesn't run
   * every dialog's Convex queries up front.
   */
  details?: ReactNode;
}
function isSubTodo(
  data: Doc<"todos"> | Doc<"subTodos">,
): data is Doc<"subTodos"> {
  return "parentId" in data;
}

const getPriorityStyles = (priority: number) => {
  switch (priority) {
    case 4:
      return "bg-red-500/10 text-red-700 dark:text-red-300";
    case 3:
      return "bg-orange-500/10 text-orange-800 dark:text-orange-300";
    case 2:
      return "bg-brand-ink/5 text-brand-ink";
    case 1:
      return "bg-brand-ink/5 text-brand-muted";
    default:
      return "bg-brand-ink/5 text-brand-ink";
  }
};

const Task = ({
  data,
  isCompleted,
  handleOnChange,
  showDetails = false,
  isLoading = false,
  isoverdue = false,
  onConfirm,
  details,
}: TodoProps) => {
  const { taskName, dueDate, priority } = data;
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div
      key={data._id}
      id={`task-${data._id}`}
      className="group flex flex-col scroll-mt-24 border-b border-brand-ink/5 px-1 py-3 transition-colors animate-in fade-in target:rounded-lg target:bg-brand-accent/10 target:ring-2 target:ring-brand-accent hover:bg-brand-ink/[0.02] sm:px-2"
    >
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <div className="flex w-full items-start gap-2.5 sm:gap-3">
          <div className="flex min-w-0 flex-1 items-start gap-2.5 sm:gap-3">
            {isLoading ? (
              <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin text-brand-accentDark" />
            ) : (
              <Checkbox
                id={`todo-${data._id}`}
                className={clsx(
                  "mt-0.5 h-4 w-4 rounded-[4px] border-brand-ink/25",
                  isCompleted &&
                    "border-brand-ink/20 data-[state=checked]:bg-brand-ink/10 data-[state=checked]:text-brand-ink/60",
                )}
                checked={isCompleted}
                onCheckedChange={handleOnChange}
                aria-label={
                  isCompleted
                    ? `Mark "${taskName}" as incomplete`
                    : `Mark "${taskName}" as complete`
                }
              />
            )}
            <DialogTrigger asChild>
              <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
                <button
                  type="button"
                  className={clsx(
                    "w-full text-left text-sm text-brand-ink transition-colors hover:text-brand-accentDark",
                    isCompleted && "text-brand-ink/35 line-through",
                  )}
                >
                  {taskName.charAt(0).toUpperCase() + taskName.slice(1)}
                </button>
                {(showDetails || (hasLocalTime(dueDate) && !isoverdue)) && (
                  <div className="flex flex-wrap gap-3">
                    {showDetails && (
                      <div className="flex items-center gap-1">
                        <GitBranch
                          className="h-3 w-3 text-brand-muted"
                          aria-hidden
                        />
                      </div>
                    )}
                    <div className="flex items-center gap-1">
                      <Calendar
                        className="h-3 w-3 text-brand-accentDark"
                        aria-hidden
                      />
                      <p className="font-mono text-[11px] text-brand-muted">
                        {formatDueDateTime(dueDate)}
                      </p>
                    </div>
                  </div>
                )}
                {isoverdue && (
                  <div className="flex items-center gap-1">
                    <Calendar
                      className="h-3 w-3 text-red-600 dark:text-red-400"
                      aria-hidden
                    />
                    <p className="font-mono text-[11px] text-red-700 dark:text-red-300">
                      {formatDueDateTime(dueDate)}
                    </p>
                  </div>
                )}
              </div>
            </DialogTrigger>
          </div>
          {isOpen && details}
          <span
            className={clsx(
              "shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium capitalize sm:text-[11px]",
              getPriorityStyles(priority),
            )}
          >
            {getPriorityLabel(priority)}
          </span>
          {isSubTodo(data) && (
            <ConfirmationDialog
              triggerButton={
                <Button
                  type="submit"
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8 shrink-0"
                >
                  <Trash2 className="h-4 w-4 text-brand-muted transition-colors group-hover:text-red-600" />
                  <span className="sr-only">Delete sub-task</span>
                </Button>
              }
              title="Are you absolutely sure?"
              description="This action cannot be undone. This will permanently delete your task and remove its data from our servers."
              onConfirm={() => onConfirm?.()}
            />
          )}
        </div>
      </Dialog>
    </div>
  );
};
export default Task;
