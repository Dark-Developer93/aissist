"use client";

import { useEffect, useState } from "react";
import {
  Calendar as CalendarIcon,
  Flag,
  Hash,
  Tag,
  Trash2,
} from "lucide-react";
import { Doc, Id } from "@/convex/_generated/dataModel";
import {
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Calendar } from "@/components/ui/calendar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import {
  combineLocalDateAndTime,
  formatDueDateTime,
  getPriorityLabel,
  hasLocalTime,
  priorityMap,
  toTimeInputValue,
} from "@/utils";
import AddTaskWrapper from "./AddTaskWrapper";
import SuggestMissingTasks from "./SuggestMissingTasks";
import ConfirmationDialog from "../confirmation-dialog/ConfirmationDialog";

const AddTaskDialog = ({ data }: { data: Doc<"todos"> }) => {
  const { projectId, labelId, _id, taskName, description } = data;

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
  // const updateSubTodoMutation = useMutation(api.queries.subTodos.updateSubTodo);

  const [isEditing, setIsEditing] = useState({
    taskName: false,
    description: false,
    priority: false,
    dueDate: false,
    project: false,
    label: false,
  });
  const [editedData, setEditedData] = useState(data);
  const [loadingTasks, setLoadingTasks] = useState<Record<string, boolean>>({});
  const toggleEdit = (field: keyof typeof isEditing) => {
    setIsEditing((prev) => ({ ...prev, [field]: !prev[field] }));
  };
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (
        !target.closest(".edit-area") &&
        !target.closest('[role="listbox"]')
      ) {
        setIsEditing({
          taskName: false,
          description: false,
          priority: false,
          dueDate: false,
          project: false,
          label: false,
        });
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
    setIsEditing({
      taskName: false,
      description: false,
      priority: false,
      dueDate: false,
      project: false,
      label: false,
    });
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

  return (
    <DialogContent className="max-w-4xl h-lvh lg:h-4/6 flex flex-col md:flex-row lg:justify-between text-right overflow-y-auto">
      <DialogHeader className="flex flex-col gap-2 w-full md:w-2/3 flex-grow overflow-y-auto">
        <DialogTitle className="edit-area">
          {isEditing.taskName ? (
            <Input
              value={editedData.taskName}
              onChange={(e) =>
                setEditedData({ ...editedData, taskName: e.target.value })
              }
              onBlur={() => toggleEdit("taskName")}
            />
          ) : (
            <button
              type="button"
              className="w-full text-left capitalize hover:text-brand-accentDark"
              onClick={() => toggleEdit("taskName")}
            >
              {editedData.taskName}
            </button>
          )}
        </DialogTitle>
        <DialogDescription asChild>
          <div className="edit-area overflow-y-auto">
            {isEditing.description ? (
              <Input
                value={editedData.description || ""}
                onChange={(e) =>
                  setEditedData({ ...editedData, description: e.target.value })
                }
                onBlur={() => toggleEdit("description")}
              />
            ) : (
              <button
                type="button"
                className="my-2 block w-full text-left capitalize hover:text-brand-accentDark"
                onClick={() => toggleEdit("description")}
              >
                {editedData.description || "Add a description"}
              </button>
            )}
            <div className="flex items-center gap-1 mt-12 border-b-2 border-gray-100 pb-2 flex-wrap sm:justify-between lg:gap-0 ">
              <div className="flex gap-1">
                {/* <ChevronDown className="w-5 h-5 text-brand-accentDark" /> */}
                <p className="font-bold flex text-sm text-gray-900">
                  Sub-tasks
                </p>
              </div>
              <div>
                <SuggestMissingTasks
                  projectId={projectId}
                  taskName={taskName}
                  description={description}
                  parentId={_id}
                  isSubTask
                />
              </div>
            </div>
            <div className="pl-4 overflow-y-auto">
              {inCompletedSubtodosByProject.map((task: Doc<"subTodos">) => (
                <Task
                  key={task._id}
                  data={task}
                  isCompleted={task.isCompleted}
                  handleOnChange={() => handleSubTaskChange(task)}
                  isLoading={loadingTasks[task._id]}
                  onConfirm={() => handleSubTaskDelete(task._id)}
                />
              ))}
              <div className="pb-4">
                <AddTaskWrapper parentTask={data} />
              </div>
              {completedSubtodosByProject.map((task: Doc<"subTodos">) => (
                <Task
                  key={task._id}
                  data={task}
                  isCompleted={task.isCompleted}
                  handleOnChange={() => handleSubTaskChange(task)}
                  isLoading={loadingTasks[task._id]}
                  onConfirm={() => handleSubTaskDelete(task._id)}
                />
              ))}
            </div>
          </div>
        </DialogDescription>
      </DialogHeader>
      <div className="flex flex-col gap-2 bg-gray-100 lg:w-2/3 overflow-y-auto">
        <div className="grid gap-2 p-4 border-b-2 w-full edit-area">
          <Label className="flex items-start">Project</Label>
          {isEditing.project ? (
            <Select
              value={editedData.projectId}
              onValueChange={(value) =>
                setEditedData({
                  ...editedData,
                  projectId: value as Id<"projects">,
                })
              }
            >
              <SelectTrigger>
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
          ) : (
            <button
              type="button"
              className="flex w-full items-center justify-start gap-2 pb-2 text-left hover:text-brand-accentDark"
              onClick={() => toggleEdit("project")}
            >
              <Hash className="w-4 h-4 text-brand-accentDark capitalize" />
              <p className="text-sm">{project?.name}</p>
            </button>
          )}
        </div>
        <div className="grid w-full gap-2 border-b border-brand-ink/10 p-4 edit-area">
          <Label className="flex items-start text-brand-ink">Due date</Label>
          {isEditing.dueDate ? (
            <div className="space-y-3">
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
              <div className="flex flex-wrap items-center gap-2 rounded-xl border border-brand-ink/10 bg-brand-cream/60 p-2.5">
                <span className="font-mono text-[11px] uppercase tracking-wide text-brand-muted">
                  Time
                </span>
                <Input
                  type="time"
                  aria-label="Due time"
                  className="h-9 w-auto border-brand-ink/15 bg-brand-paper font-mono text-sm text-brand-ink focus-visible:ring-brand-accent"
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
                    className="text-brand-muted hover:text-brand-ink"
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
                  <span className="text-xs text-brand-muted">
                    Optional — leave empty for a date-only task
                  </span>
                )}
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="flex w-full items-center justify-start gap-2 pb-2 text-left hover:text-brand-accentDark"
              onClick={() => toggleEdit("dueDate")}
            >
              <CalendarIcon className="h-4 w-4 text-brand-accentDark" />
              <p className="font-mono text-sm text-brand-ink">
                {formatDueDateTime(editedData.dueDate)}
              </p>
            </button>
          )}
        </div>
        <div className="grid gap-2 p-4 border-b-2 w-full edit-area">
          <Label className="flex items-start">Priority</Label>
          {isEditing.priority ? (
            <Select
              value={editedData.priority?.toString()}
              onValueChange={(value) =>
                setEditedData({ ...editedData, priority: parseInt(value, 10) })
              }
            >
              <SelectTrigger>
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
          ) : (
            <button
              type="button"
              className="flex w-full items-center justify-start gap-2 pb-2 text-left hover:text-brand-accentDark"
              onClick={() => toggleEdit("priority")}
            >
              <Flag className="w-4 h-4 text-brand-accentDark capitalize" />
              <p className="text-sm">{getPriorityLabel(data.priority)}</p>
            </button>
          )}
        </div>
        <div className="grid gap-2 p-4 border-b-2 w-full edit-area">
          <Label className="flex items-start">Label</Label>
          {isEditing.label ? (
            <Select
              value={editedData.labelId}
              onValueChange={(value) =>
                setEditedData({ ...editedData, labelId: value as Id<"labels"> })
              }
            >
              <SelectTrigger>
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
          ) : (
            <button
              type="button"
              className="flex w-full items-center justify-start gap-2 pb-2 text-left hover:text-brand-accentDark"
              onClick={() => toggleEdit("label")}
            >
              <Tag className="w-4 h-4 text-brand-accentDark capitalize" />
              <p className="text-sm">{label?.name}</p>
            </button>
          )}
        </div>
        <div className="flex gap-2 p-4 w-full justify-end">
          <Button
            variant="outline"
            onClick={handleSave}
            className="hover:text-brand-accentDark"
          >
            Save Changes
          </Button>
          <ConfirmationDialog
            triggerButton={
              <Button type="submit" variant="ghost" className="group">
                <Trash2 className="w-4 h-4 group-hover:text-red-600 transition-colors" />
              </Button>
            }
            title="Are you absolutely sure?"
            description="This action cannot be undone. This will permanently delete your task and remove its data from our servers."
            onConfirm={handleDeleteTodo}
          />
        </div>
      </div>
    </DialogContent>
  );
};
export default AddTaskDialog;
