"use client";

import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import {
  Calendar as CalendarIcon,
  Flag,
  Hash,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { usePathname } from "next/navigation";
import { Doc, Id } from "@/convex/_generated/dataModel";
import {
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useMutation, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useToast } from "@/hooks/use-toast";
import Task from "@/components/todos/Task";
import AppBreadcrumb from "@/components/nav/AppBreadcrumb";
import {
  buildTaskDetailCrumbs,
  getTaskDialogOrigin,
} from "@/lib/navigation/taskOrigin";
import {
  combineLocalDateAndTime,
  formatDueDateTime,
  getPriorityLabel,
  hasLocalTime,
  priorityMap,
  toTimeInputValue,
} from "@/utils";
import { cn } from "@/lib/utils";
import AddTaskWrapper from "./AddTaskWrapper";
import SuggestMissingTasks from "./SuggestMissingTasks";
import SubTaskDetailsDialog from "./SubTaskDetailsDialog";
import ConfirmationDialog from "../confirmation-dialog/ConfirmationDialog";

type EditField =
  | "taskName"
  | "description"
  | "priority"
  | "dueDate"
  | "project"
  | "label";

const emptyEditing: Record<EditField, boolean> = {
  taskName: false,
  description: false,
  priority: false,
  dueDate: false,
  project: false,
  label: false,
};

function MetaRow({
  icon: Icon,
  label,
  display,
  displayClassName,
  editing,
  onEdit,
  children,
}: {
  icon: ComponentType<{ className?: string }>;
  label: string;
  display: string;
  displayClassName?: string;
  editing: boolean;
  onEdit: () => void;
  children: ReactNode;
}) {
  if (editing) {
    return (
      <div className="space-y-2 rounded-xl border border-brand-ink/10 bg-brand-paper p-2.5">
        <div className="flex items-center gap-2 px-0.5 text-xs font-medium text-brand-muted">
          <Icon className="h-3.5 w-3.5 text-brand-accentDark" aria-hidden />
          {label}
        </div>
        {children}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onEdit}
      className="flex w-full items-center gap-2 rounded-xl border border-transparent px-2.5 py-2 text-left transition-colors hover:border-brand-ink/10 hover:bg-brand-paper focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
    >
      <Icon className="h-4 w-4 shrink-0 text-brand-accentDark" aria-hidden />
      <span className="w-16 shrink-0 text-xs text-brand-muted">{label}</span>
      <span
        className={cn(
          "min-w-0 flex-1 truncate text-sm text-brand-ink",
          displayClassName,
        )}
      >
        {display}
      </span>
    </button>
  );
}

/**
 * Task details dialog opened from a task row. Single warm paper surface with
 * a compact metadata column and a clear Delete / Save footer.
 */
const AddTaskDialog = ({ data }: { data: Doc<"todos"> }) => {
  const { projectId, labelId, _id, taskName, description } = data;
  const pathname = usePathname() || "/loggedin";

  const { toast } = useToast();
  const project = useQuery(api.queries.projects.getProjectByProjectId, {
    projectId,
  });
  const label = useQuery(api.queries.labels.getLabelByLabelId, { labelId });
  const projects = useQuery(api.queries.projects.getProjects) || [];
  const labels = useQuery(api.queries.labels.getLabels) || [];

  const inCompletedSubtodosByProject =
    useQuery(api.queries.subTodos.inCompleteSubTodos, { parentId: _id }) ?? [];

  const completedSubtodosByProject =
    useQuery(api.queries.subTodos.completedSubTodos, { parentId: _id }) ?? [];

  const checkASubTodoMutation = useMutation(api.queries.subTodos.checkASubTodo);
  const unCheckASubTodoMutation = useMutation(
    api.queries.subTodos.unCheckASubTodo,
  );

  const deleteATodoMutation = useMutation(api.queries.todos.deleteATodo);
  const updateTodoMutation = useMutation(api.queries.todos.updateTodo);

  const deleteASubTodoMutation = useMutation(
    api.queries.subTodos.deleteASubTodo,
  );

  const [isEditing, setIsEditing] = useState(emptyEditing);
  const [editedData, setEditedData] = useState(data);
  const [loadingTasks, setLoadingTasks] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setEditedData(data);
  }, [data]);

  const toggleEdit = (field: EditField) => {
    setIsEditing((prev) => ({ ...prev, [field]: !prev[field] }));
  };

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (
        !target.closest(".edit-area") &&
        !target.closest('[role="listbox"]') &&
        !target.closest("[data-radix-popper-content-wrapper]")
      ) {
        setIsEditing(emptyEditing);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleSubTaskChange = async (task: Doc<"subTodos">) => {
    setLoadingTasks((prev) => ({ ...prev, [task._id]: true }));
    try {
      if (task.isCompleted) {
        await unCheckASubTodoMutation({ taskId: task._id });
      } else {
        await checkASubTodoMutation({ taskId: task._id });
        toast({
          title: "Task completed",
          duration: 3000,
        });
      }
    } finally {
      setLoadingTasks((prev) => ({ ...prev, [task._id]: false }));
    }
  };

  const handleSave = () => {
    updateTodoMutation({
      taskId: _id,
      taskName: editedData.taskName,
      description: editedData.description,
      priority: editedData.priority || 2,
      dueDate: editedData.dueDate,
      projectId: editedData.projectId,
      labelId: editedData.labelId,
    });
    setIsEditing(emptyEditing);
    toast({
      title: "Task updated",
      duration: 3000,
    });
  };

  // The delete mutations resolve to null when the delete failed (see
  // convex/queries/todos.ts), so check the awaited result, not the promise.
  const handleDeleteTodo = async () => {
    const deletedId = await deleteATodoMutation({ taskId: _id }).catch(
      () => null,
    );
    toast({
      title: deletedId === null ? "Couldn't delete the task" : "Task deleted",
      duration: 3000,
    });
  };

  const handleSubTaskDelete = async (subTaskId: Id<"subTodos">) => {
    const deletedId = await deleteASubTodoMutation({
      taskId: subTaskId,
    }).catch(() => null);
    toast({
      title:
        deletedId === null
          ? "Couldn't delete the sub-task"
          : "Sub-task deleted",
      duration: 3000,
    });
  };

  const projectName =
    projects.find((option) => option._id === editedData.projectId)?.name ||
    project?.name ||
    "Inbox";
  const labelName =
    labels.find((option) => option._id === editedData.labelId)?.name ||
    label?.name ||
    "No label";

  const origin = getTaskDialogOrigin(pathname, {
    projectName: project?.name,
    labelName: label?.name,
  });
  const detailCrumbs = buildTaskDetailCrumbs({
    origin,
    project: {
      id: editedData.projectId,
      name: projectName,
    },
  });

  return (
    <DialogContent
      hideCloseButton
      className="flex max-h-[min(90vh,40rem)] w-[calc(100%-1.5rem)] flex-col gap-0 overflow-hidden border-brand-ink/10 bg-brand-paper p-0 text-brand-ink shadow-lift sm:max-w-3xl"
    >
      <DialogHeader className="edit-area shrink-0 space-y-0 border-b border-brand-ink/10 px-4 py-3 text-left sm:px-5">
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1 space-y-2">
            <AppBreadcrumb crumbs={detailCrumbs} inDialog />
            <DialogTitle className="font-display text-lg font-semibold leading-snug tracking-tight text-brand-ink">
              {isEditing.taskName ? (
                <Input
                  autoFocus
                  value={editedData.taskName}
                  onChange={(event) =>
                    setEditedData({
                      ...editedData,
                      taskName: event.target.value,
                    })
                  }
                  onBlur={() => toggleEdit("taskName")}
                  className="h-9 border-brand-ink/15 bg-brand-paper font-display text-lg font-semibold text-brand-ink"
                />
              ) : (
                <button
                  type="button"
                  className="w-full rounded-md text-left hover:text-brand-accentDark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                  onClick={() => toggleEdit("taskName")}
                >
                  {editedData.taskName}
                </button>
              )}
            </DialogTitle>
            <DialogDescription className="sr-only">
              Edit task details, metadata, and sub-tasks.
            </DialogDescription>
          </div>
          <DialogClose
            type="button"
            aria-label="Close"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-brand-muted transition-colors hover:bg-brand-ink/5 hover:text-brand-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-offset-2 focus-visible:ring-offset-brand-paper"
          >
            <X className="h-4 w-4" aria-hidden />
          </DialogClose>
        </div>
      </DialogHeader>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto md:flex-row">
        <div className="flex min-w-0 flex-1 flex-col gap-4 p-4 sm:p-5">
          <div className="edit-area">
            {isEditing.description ? (
              <Textarea
                autoFocus
                value={editedData.description || ""}
                onChange={(event) =>
                  setEditedData({
                    ...editedData,
                    description: event.target.value,
                  })
                }
                onBlur={() => toggleEdit("description")}
                className="min-h-[4.5rem] resize-none border-brand-ink/10 bg-brand-cream/40 text-sm text-brand-ink"
                placeholder="Add a description"
              />
            ) : (
              <button
                type="button"
                className="block w-full rounded-lg px-1 py-1 text-left text-sm leading-relaxed text-brand-muted hover:bg-brand-ink/5 hover:text-brand-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
                onClick={() => toggleEdit("description")}
              >
                {editedData.description || "Add a description"}
              </button>
            )}
          </div>

          <section className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-eyebrow">Sub-tasks</p>
              <SuggestMissingTasks
                projectId={projectId}
                taskName={taskName}
                description={description}
                parentId={_id}
                isSubTask
              />
            </div>
            <div className="space-y-1">
              {inCompletedSubtodosByProject.map((task: Doc<"subTodos">) => (
                <Task
                  key={task._id}
                  data={task}
                  isCompleted={task.isCompleted}
                  handleOnChange={() => handleSubTaskChange(task)}
                  isLoading={loadingTasks[task._id]}
                  onConfirm={() => handleSubTaskDelete(task._id)}
                  details={
                    <SubTaskDetailsDialog subtask={task} parent={data} />
                  }
                />
              ))}
              <AddTaskWrapper parentTask={data} />
              {completedSubtodosByProject.map((task: Doc<"subTodos">) => (
                <Task
                  key={task._id}
                  data={task}
                  isCompleted={task.isCompleted}
                  handleOnChange={() => handleSubTaskChange(task)}
                  isLoading={loadingTasks[task._id]}
                  onConfirm={() => handleSubTaskDelete(task._id)}
                  details={
                    <SubTaskDetailsDialog subtask={task} parent={data} />
                  }
                />
              ))}
            </div>
          </section>
        </div>

        <aside className="edit-area shrink-0 space-y-1 border-t border-brand-ink/10 bg-brand-cream/55 p-3 md:w-64 md:border-l md:border-t-0 lg:w-72">
          <MetaRow
            icon={Hash}
            label="Project"
            editing={isEditing.project}
            onEdit={() => toggleEdit("project")}
            display={projectName}
          >
            <Select
              value={editedData.projectId}
              onValueChange={(value) =>
                setEditedData({
                  ...editedData,
                  projectId: value as Id<"projects">,
                })
              }
            >
              <SelectTrigger className="h-8 border-brand-ink/15 bg-brand-paper">
                <SelectValue placeholder="Select a project" />
              </SelectTrigger>
              <SelectContent>
                {projects.map((option: Doc<"projects">) => (
                  <SelectItem key={option._id} value={option._id}>
                    {option.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </MetaRow>

          <MetaRow
            icon={CalendarIcon}
            label="Due date"
            editing={isEditing.dueDate}
            onEdit={() => toggleEdit("dueDate")}
            display={formatDueDateTime(editedData.dueDate)}
            displayClassName="font-mono"
          >
            <div className="space-y-2">
              <Calendar
                mode="single"
                selected={new Date(editedData.dueDate)}
                onSelect={(date) => {
                  if (!date) return;
                  const prev = new Date(editedData.dueDate);
                  const next = new Date(date);
                  next.setHours(
                    prev.getHours(),
                    prev.getMinutes(),
                    prev.getSeconds(),
                    0,
                  );
                  setEditedData({
                    ...editedData,
                    dueDate: next.getTime(),
                  });
                }}
                className="rounded-xl border border-brand-ink/10 bg-brand-paper shadow-soft"
              />
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-brand-ink/10 bg-brand-paper p-2">
                <span className="font-mono text-[11px] uppercase tracking-wide text-brand-muted">
                  Time
                </span>
                <Input
                  type="time"
                  aria-label="Due time"
                  className="h-8 w-auto border-brand-ink/15 bg-brand-cream/40 font-mono text-sm"
                  value={
                    hasLocalTime(editedData.dueDate)
                      ? toTimeInputValue(editedData.dueDate)
                      : ""
                  }
                  onChange={(event) => {
                    const { value } = event.target;
                    setEditedData({
                      ...editedData,
                      dueDate: combineLocalDateAndTime(
                        editedData.dueDate,
                        value || null,
                      ),
                    });
                  }}
                />
                {hasLocalTime(editedData.dueDate) ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-8 text-brand-muted hover:text-brand-ink"
                    onClick={() =>
                      setEditedData({
                        ...editedData,
                        dueDate: combineLocalDateAndTime(
                          editedData.dueDate,
                          null,
                        ),
                      })
                    }
                  >
                    Clear time
                  </Button>
                ) : (
                  <span className="text-xs text-brand-muted">Optional</span>
                )}
              </div>
            </div>
          </MetaRow>

          <MetaRow
            icon={Flag}
            label="Priority"
            editing={isEditing.priority}
            onEdit={() => toggleEdit("priority")}
            display={getPriorityLabel(editedData.priority)}
          >
            <Select
              value={editedData.priority?.toString()}
              onValueChange={(value) =>
                setEditedData({
                  ...editedData,
                  priority: parseInt(value, 10),
                })
              }
            >
              <SelectTrigger className="h-8 border-brand-ink/15 bg-brand-paper">
                <SelectValue placeholder="Select priority" />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(priorityMap).map(([key, value]) => (
                  <SelectItem key={key} value={value.toString()}>
                    {getPriorityLabel(value)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </MetaRow>

          <MetaRow
            icon={Tag}
            label="Label"
            editing={isEditing.label}
            onEdit={() => toggleEdit("label")}
            display={labelName}
          >
            <Select
              value={editedData.labelId}
              onValueChange={(value) =>
                setEditedData({
                  ...editedData,
                  labelId: value as Id<"labels">,
                })
              }
            >
              <SelectTrigger className="h-8 border-brand-ink/15 bg-brand-paper">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {labels.map((option: Doc<"labels">) => (
                  <SelectItem key={option._id} value={option._id}>
                    {option.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </MetaRow>
        </aside>
      </div>

      <div className="flex shrink-0 items-center justify-between gap-3 border-t border-brand-ink/10 bg-brand-paper px-4 py-3 sm:px-5">
        <ConfirmationDialog
          triggerButton={
            <Button
              type="button"
              variant="outline"
              className="gap-2 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" aria-hidden />
              Delete
            </Button>
          }
          title="Are you absolutely sure?"
          description="This action cannot be undone. This will permanently delete your task and remove its data from our servers."
          onConfirm={handleDeleteTodo}
        />
        <Button
          type="button"
          onClick={handleSave}
          className="bg-brand-ink px-5 text-brand-cream hover:bg-brand-ink/90"
        >
          Save
        </Button>
      </div>
    </DialogContent>
  );
};

export default AddTaskDialog;
