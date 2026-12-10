"use client";

import { Dispatch, SetStateAction, useEffect, useRef, useState } from "react";
import {
  CalendarIcon,
  Inbox,
  List,
  Sparkles,
  Tag,
  Text,
  X,
} from "lucide-react";
import { useAction, useQuery } from "convex/react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@/components/ui/button";
import { DialogClose } from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Doc, Id } from "@/convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import { isNeonDataBackend } from "@/lib/data/backend";
import { neonApi } from "@/lib/query/api-client";
import {
  useCreateSubTodoMutation,
  useCreateTodoMutation,
  useNeonDefaultLabel,
  useNeonDefaultProject,
  useNeonLabels,
  useNeonProjects,
} from "@/lib/query/hooks";
import { cn } from "@/lib/utils";
import { formatDate, formatDueDateTime } from "@/utils/date";
import { priorityMap, getPriorityLabel } from "@/utils";
import DuplicateWarning from "@/components/smart/DuplicateWarning";
import MetaSuggestions from "@/components/smart/MetaSuggestions";
import QuickAddPreview, {
  type QuickAddPreviewData,
} from "@/components/smart/QuickAddPreview";
import { usePreferences } from "@/components/providers/PreferencesProvider";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";

const FormSchema = z.object({
  taskName: z.string().min(2, {
    message: "Task name must be at least 2 characters.",
  }),
  description: z.string().optional().default(""),
  dueDate: z.date({ required_error: "A due date is required" }),
  priority: z.string().min(1, { message: "Please select a priority" }),
  projectId: z.string().min(1, { message: "Please select a Project" }),
  labelId: z.string().min(1, { message: "Please select a Label" }),
});

const getPriorityString = (value: number) => {
  return (
    Object.entries(priorityMap).find(([, v]) => v === value)?.[0] || "medium"
  );
};

// The priority select uses priorityMap keys ("high"); the default value is
// the numeric string ("2"). Accept both.
const toPriorityNumber = (value: string) => {
  if (value in priorityMap) {
    return priorityMap[value as keyof typeof priorityMap];
  }
  const parsed = parseInt(value, 10);
  return Number.isNaN(parsed) ? priorityMap.medium : parsed;
};

type FormValues = z.infer<typeof FormSchema>;

function AddTaskInlineNeon({
  setShowAddTask,
  parentTask,
  projectId: myProjectId,
  labelId: myLabelId,
  initialTaskName = "",
  dueToday = false,
  autoFocus = false,
  variant = "inline",
}: {
  setShowAddTask: Dispatch<SetStateAction<boolean>>;
  parentTask?: Doc<"todos">;
  projectId?: Id<"projects">;
  labelId?: Id<"labels">;
  initialTaskName?: string;
  dueToday?: boolean;
  autoFocus?: boolean;
  variant?: "inline" | "dialog";
}) {
  const { toast } = useToast();
  const { preferences } = usePreferences();
  const neon = true;
  const neonProjects = useNeonProjects(true);
  const neonLabels = useNeonLabels(true);
  const neonDefaultProject = useNeonDefaultProject(true);
  const neonDefaultLabel = useNeonDefaultLabel(true);
  const projects = neonProjects.data ?? [];
  const labels = neonLabels.data ?? [];
  const defaultProject = neonDefaultProject.data;
  const defaultLabel = neonDefaultLabel.data;
  const taskNameRef = useRef<HTMLInputElement | null>(null);

  const labelId = myLabelId || parentTask?.labelId || defaultLabel?._id || "";
  const priority = parentTask?.priority?.toString() || "2";
  const parentId = parentTask?._id;
  const projectId =
    myProjectId || parentTask?.projectId || defaultProject?._id || "";

  const createNeonTodo = useCreateTodoMutation();
  const createNeonSubTodo = useCreateSubTodoMutation();

  const initialDue = (() => {
    if (dueToday) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      return today;
    }
    return new Date();
  })();

  const defaultValues = {
    taskName: initialTaskName,
    description: "",
    priority,
    dueDate: initialDue,
    projectId,
    labelId,
  };

  const form = useForm<FormValues>({
    resolver: zodResolver(FormSchema),
    defaultValues,
  });

  const [quickPreview, setQuickPreview] = useState<QuickAddPreviewData | null>(
    null,
  );
  const [parsing, setParsing] = useState(false);
  const [confirmingQuick, setConfirmingQuick] = useState(false);
  const [duplicateState, setDuplicateState] = useState<{
    severity: "similar" | "likely";
    matches: { id: string; title: string; score: number }[];
    pending: FormValues;
  } | null>(null);
  const [metaSuggestion, setMetaSuggestion] = useState<{
    projectId: string | null;
    labelId: string | null;
    priority: number | null;
    projectName?: string | null;
    labelName?: string | null;
    support: number;
  } | null>(null);
  const suggestTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suggestSeq = useRef(0);

  useEffect(() => {
    if (projectId && !form.getValues("projectId")) {
      form.setValue("projectId", projectId);
    }
    if (labelId && !form.getValues("labelId")) {
      form.setValue("labelId", labelId);
    }
  }, [form, projectId, labelId]);

  useEffect(() => {
    if (initialTaskName) {
      form.setValue("taskName", initialTaskName);
    }
  }, [form, initialTaskName]);

  useEffect(() => {
    if (!autoFocus) return undefined;
    const id = window.setTimeout(() => {
      taskNameRef.current?.focus();
    }, 50);
    return () => window.clearTimeout(id);
  }, [autoFocus]);

  useEffect(() => {
    return () => {
      if (suggestTimer.current) clearTimeout(suggestTimer.current);
    };
  }, []);

  const saveTask = async (values: FormValues) => {
    // Calendar picks are local midnight; quick-add may include a clock time.
    const due = values.dueDate;
    const hasClock =
      due.getHours() !== 0 || due.getMinutes() !== 0 || due.getSeconds() !== 0;
    const task = {
      taskName: values.taskName,
      description: values.description,
      priority: toPriorityNumber(values.priority),
      dueDate: hasClock ? due.valueOf() : new Date(formatDate(due)).valueOf(),
      projectId: values.projectId as Id<"projects">,
      labelId: values.labelId as Id<"labels">,
    };

    if (parentId) {
      await createNeonSubTodo.mutateAsync({ ...task, parentId });
    } else {
      await createNeonTodo.mutateAsync(task);
    }
    toast({
      title: parentId ? "Sub-task added" : "Task added",
      duration: 3000,
    });
    form.reset({
      ...defaultValues,
      taskName: "",
      projectId: form.getValues("projectId") || projectId,
      labelId: form.getValues("labelId") || labelId,
    });
    setQuickPreview(null);
    setDuplicateState(null);
    setMetaSuggestion(null);
    if (variant === "dialog") {
      setShowAddTask(false);
    }
  };

  const runDuplicateGate = async (values: FormValues) => {
    // Sub-tasks skip duplicate search against top-level todos for now.
    if (parentId || !preferences.duplicateDetection) {
      await saveTask(values);
      return;
    }
    try {
      const result = (await neonApi.ai.duplicates({
            title: values.taskName,
          })) as {
            severity: "none" | "similar" | "likely";
            hits: { id: string; title: string; score: number }[];
          };
      const matches = result.hits;
      if (result.severity === "none" || matches.length === 0) {
        await saveTask(values);
        return;
      }
      setDuplicateState({
        severity: result.severity as "similar" | "likely",
        matches,
        pending: values,
      });
    } catch {
      // If the check fails (rate limit / Gemini), still allow add.
      await saveTask(values);
    }
  };

  const mergeParsedIntoValues = (
    values: FormValues,
    parsed: {
      title: string;
      dueDate: number | null;
      priority: number | null;
      projectId: string | null;
      labelId: string | null;
    },
  ): FormValues => ({
    taskName: parsed.title.trim() || values.taskName,
    description: values.description,
    dueDate: parsed.dueDate ? new Date(parsed.dueDate) : values.dueDate,
    priority:
      parsed.priority != null
        ? getPriorityString(parsed.priority)
        : values.priority,
    projectId: parsed.projectId || values.projectId,
    labelId: parsed.labelId || values.labelId,
  });

  async function onSubmit(values: FormValues) {
    if (!values.projectId || !values.labelId) {
      return;
    }
    try {
      // Quick add: when AI helpers are on, parse NL first then save.
      // Fall back to plain text if parse is off or fails.
      if (!parentId && preferences.autoSuggestOnNewTasks) {
        setParsing(true);
        try {
          const parsed = await neonApi.ai.quickAdd(values.taskName);
          if (parsed.title.trim()) {
            const merged = mergeParsedIntoValues(values, parsed);
            form.setValue("taskName", merged.taskName);
            form.setValue("dueDate", merged.dueDate);
            form.setValue("priority", merged.priority);
            form.setValue("projectId", merged.projectId);
            form.setValue("labelId", merged.labelId);
            await runDuplicateGate(merged);
            return;
          }
        } catch {
          // Fall through to plain save.
        } finally {
          setParsing(false);
        }
      }
      await runDuplicateGate(values);
    } catch {
      toast({
        title: "Couldn't add the task. Please try again.",
        duration: 3000,
      });
    }
  }

  const handleParse = async () => {
    const text = form.getValues("taskName");
    if (!text.trim()) {
      toast({ title: "Type a task first", duration: 2000 });
      return;
    }
    if (!preferences.autoSuggestOnNewTasks) {
      toast({
        title: "Smart add is off in Settings",
        duration: 3000,
      });
      return;
    }
    setParsing(true);
    try {
      const parsed = await neonApi.ai.quickAdd(text);
      if (!parsed.title.trim()) {
        toast({
          title: "Couldn't find a task title in that text",
          duration: 3000,
        });
        return;
      }
      setQuickPreview({
        title: parsed.title,
        dueDate: parsed.dueDate,
        priority: parsed.priority,
        projectId: parsed.projectId,
        projectName: parsed.projectName,
        labelId: parsed.labelId,
        labelName: parsed.labelName,
        projects:
          "projects" in parsed && Array.isArray(parsed.projects)
            ? parsed.projects
            : [],
        labels:
          "labels" in parsed && Array.isArray(parsed.labels)
            ? parsed.labels
            : [],
      });
      // Prefill the form so "Edit" leaves the user with the parsed fields.
      form.setValue("taskName", parsed.title);
      if (parsed.dueDate) {
        form.setValue("dueDate", new Date(parsed.dueDate));
      }
      if (parsed.priority != null) {
        form.setValue("priority", getPriorityString(parsed.priority));
      }
      if (parsed.projectId) {
        form.setValue("projectId", parsed.projectId);
      }
      if (parsed.labelId) {
        form.setValue("labelId", parsed.labelId);
      }
    } catch {
      toast({
        title: "Couldn't parse that task",
        duration: 3000,
      });
    } finally {
      setParsing(false);
    }
  };

  const confirmQuickAdd = async () => {
    if (!quickPreview) return;
    setConfirmingQuick(true);
    try {
      const values: FormValues = {
        taskName: quickPreview.title,
        description: form.getValues("description") || "",
        dueDate: quickPreview.dueDate
          ? new Date(quickPreview.dueDate)
          : form.getValues("dueDate"),
        priority:
          quickPreview.priority != null
            ? getPriorityString(quickPreview.priority)
            : form.getValues("priority"),
        projectId:
          quickPreview.projectId || form.getValues("projectId") || projectId,
        labelId: quickPreview.labelId || form.getValues("labelId") || labelId,
      };
      await runDuplicateGate(values);
      setQuickPreview(null);
    } catch {
      toast({
        title: "Couldn't add the task. Please try again.",
        duration: 3000,
      });
    } finally {
      setConfirmingQuick(false);
    }
  };

  const scheduleMetaSuggest = (title: string) => {
    if (parentId || quickPreview || !preferences.autoSuggestOnNewTasks) {
      if (!preferences.autoSuggestOnNewTasks) {
        setMetaSuggestion(null);
      }
      return;
    }
    if (suggestTimer.current) clearTimeout(suggestTimer.current);
    const trimmed = title.trim();
    if (trimmed.length < 4) {
      setMetaSuggestion(null);
      return;
    }
    suggestSeq.current += 1;
    const seq = suggestSeq.current;
    suggestTimer.current = setTimeout(async () => {
      try {
        const result = (await neonApi.ai.suggestMeta({ title: trimmed })) as {
              projectId: string | null;
              labelId: string | null;
              priority: number | null;
              support: number;
            };
        if (seq !== suggestSeq.current) return;
        if (result.support === 0) {
          setMetaSuggestion(null);
          return;
        }
        const convexResult = result as {
          projects?: { id: string; name: string }[];
          labels?: { id: string; name: string }[];
        };
        const projectName = neon
          ? projects.find((p) => p._id === result.projectId)?.name
          : convexResult.projects?.find((p) => p.id === result.projectId)?.name;
        const labelName = neon
          ? labels.find((l) => l._id === result.labelId)?.name
          : convexResult.labels?.find((l) => l.id === result.labelId)?.name;
        setMetaSuggestion({
          projectId: result.projectId,
          labelId: result.labelId,
          priority: result.priority,
          projectName,
          labelName,
          support: result.support,
        });
      } catch {
        // Silent: suggestions are best-effort.
      }
    }, 900);
  };

  const applyMeta = () => {
    if (!metaSuggestion) return;
    if (metaSuggestion.projectId) {
      form.setValue("projectId", metaSuggestion.projectId);
    }
    if (metaSuggestion.labelId) {
      form.setValue("labelId", metaSuggestion.labelId);
    }
    if (metaSuggestion.priority != null) {
      form.setValue("priority", getPriorityString(metaSuggestion.priority));
    }
    setMetaSuggestion(null);
  };

  const isDialog = variant === "dialog";
  // Dialog sits on one paper surface — keep field chrome on that same fill so
  // cream/white nesting and a mismatched footer strip never appear.
  const fieldChrome = isDialog
    ? "border-brand-ink/15 bg-brand-paper hover:bg-brand-ink/5"
    : "border-brand-ink/15 bg-brand-cream/40 hover:bg-brand-ink/5";

  return (
    <div className={cn(isDialog && "min-w-0")}>
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className={cn(
            "space-y-3 rounded-xl border border-brand-ink/10 bg-brand-paper p-3 shadow-soft",
            isDialog && "rounded-none border-0 bg-transparent p-0 shadow-none",
          )}
        >
          <FormField
            control={form.control}
            name="taskName"
            render={({ field }) => (
              <FormItem className="space-y-1.5">
                <FormControl>
                  <div
                    className={cn(
                      "flex min-w-0 items-center gap-2",
                      isDialog ? "flex-nowrap" : "flex-wrap",
                    )}
                  >
                    <Input
                      id="taskName"
                      type="text"
                      placeholder={
                        isDialog
                          ? "Task name or natural language…"
                          : 'Task name, or "call Sam tomorrow 3pm p1 #work"'
                      }
                      className={cn(
                        "min-w-0 flex-1 border-0 bg-transparent font-display text-base font-semibold text-brand-ink shadow-none ring-offset-0 placeholder:text-brand-muted focus-visible:ring-0 focus-visible:ring-offset-0 md:text-lg",
                        isDialog && "h-9 px-0",
                      )}
                      {...field}
                      ref={(element) => {
                        field.ref(element);
                        taskNameRef.current = element;
                      }}
                      onChange={(event) => {
                        field.onChange(event);
                        scheduleMetaSuggest(event.target.value);
                      }}
                    />
                    {!parentId && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className={cn(
                          "h-8 shrink-0 gap-1.5 px-2.5 text-brand-ink sm:px-3",
                          isDialog
                            ? "border-brand-ink/15 bg-brand-paper hover:bg-brand-accent/20"
                            : "border-brand-ink/15 bg-brand-cream/60 hover:bg-brand-accent/20",
                        )}
                        title="Parse natural language into date, time, priority, project, and label"
                        aria-label="Smart add — parse natural language"
                        disabled={parsing || !preferences.autoSuggestOnNewTasks}
                        onClick={handleParse}
                      >
                        <Sparkles
                          className={cn(
                            "h-4 w-4 text-brand-accentDark",
                            parsing && "animate-pulse",
                          )}
                          aria-hidden
                        />
                        Smart add
                      </Button>
                    )}
                    {isDialog ? (
                      <DialogClose
                        type="button"
                        aria-label="Close"
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-brand-muted transition-colors hover:bg-brand-ink/5 hover:text-brand-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-offset-2 focus-visible:ring-offset-brand-paper"
                      >
                        <X className="h-4 w-4" aria-hidden />
                      </DialogClose>
                    ) : null}
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {quickPreview && (
            <QuickAddPreview
              data={quickPreview}
              confirming={confirmingQuick}
              onCancel={() => setQuickPreview(null)}
              onConfirm={confirmQuickAdd}
            />
          )}

          {duplicateState && (
            <DuplicateWarning
              severity={duplicateState.severity}
              matches={duplicateState.matches}
              onDismiss={() => setDuplicateState(null)}
              onAddAnyway={async () => {
                const { pending } = duplicateState;
                setDuplicateState(null);
                try {
                  await saveTask(pending);
                } catch {
                  toast({
                    title: "Couldn't add the task. Please try again.",
                    duration: 3000,
                  });
                }
              }}
            />
          )}

          {metaSuggestion && !quickPreview && !duplicateState && (
            <MetaSuggestions
              suggestion={metaSuggestion}
              onApply={applyMeta}
              onDismiss={() => setMetaSuggestion(null)}
            />
          )}

          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormControl>
                  <div className="flex items-start gap-2">
                    <Text
                      className="mt-2.5 h-4 w-4 text-brand-accentDark"
                      aria-hidden
                    />
                    <Textarea
                      id="description"
                      placeholder="Description"
                      className={cn(
                        "resize-none border-brand-ink/10",
                        isDialog
                          ? "bg-brand-paper focus-visible:ring-brand-accent"
                          : "bg-brand-cream/40",
                      )}
                      {...field}
                    />
                  </div>
                </FormControl>
              </FormItem>
            )}
          />
          <div className="flex flex-wrap gap-3">
            <FormField
              control={form.control}
              name="dueDate"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <Popover>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button
                          variant="outline"
                          className={cn(
                            "flex gap-2 pl-3 font-normal",
                            fieldChrome,
                            !field.value && "text-brand-muted",
                          )}
                        >
                          <CalendarIcon className="h-4 w-4 text-brand-accentDark" />
                          {field.value ? (
                            <span className="font-mono text-sm text-brand-ink">
                              {formatDueDateTime(field.value)}
                            </span>
                          ) : (
                            <span>Pick a date</span>
                          )}
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={field.value}
                        onSelect={field.onChange}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="priority"
              render={({ field }) => (
                <FormItem>
                  <Select
                    onValueChange={field.onChange}
                    value={
                      field.value in priorityMap
                        ? field.value
                        : getPriorityString(
                            parseInt(field.value || priority, 10),
                          )
                    }
                  >
                    <FormControl>
                      <SelectTrigger className={cn("gap-2", fieldChrome)}>
                        <List className="h-4 w-4 text-brand-accentDark" />
                        <SelectValue placeholder="Select a Priority" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {Object.entries(priorityMap).map(([key, value]) => (
                        <SelectItem key={key} value={key}>
                          {getPriorityLabel(value)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="labelId"
              render={({ field }) => (
                <FormItem>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger className={cn("gap-2", fieldChrome)}>
                        <Tag className="h-4 w-4 text-brand-accentDark" />
                        <SelectValue placeholder="Select a Label" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {labels.map((label) => (
                        <SelectItem key={label._id} value={label._id}>
                          {label?.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <div
            className={cn(
              "flex flex-col gap-2 border-t border-brand-ink/10 pt-3 lg:flex-row lg:items-center lg:justify-between",
              // CardFooter defaults add padding/bg; keep the dialog footer on the
              // same paper fill as the rest of the single surface.
              !isDialog && "rounded-b-xl",
            )}
          >
            <div className="w-full lg:w-1/3">
              <FormField
                control={form.control}
                name="projectId"
                render={({ field }) => (
                  <FormItem>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className={cn(fieldChrome)}>
                          <Inbox className="h-4 w-4 text-brand-accentDark" />
                          <SelectValue placeholder="Select a Project" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {projects.map((project) => (
                          <SelectItem key={project._id} value={project._id}>
                            {project?.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="flex gap-2 self-end">
              <Button
                className={cn(
                  "px-5 text-brand-ink",
                  isDialog
                    ? "border-brand-ink/15 bg-brand-paper hover:bg-brand-ink/5"
                    : "border-brand-ink/15 bg-brand-cream/60 hover:bg-brand-ink/5",
                )}
                variant="outline"
                type="button"
                onClick={() => setShowAddTask(false)}
              >
                Cancel
              </Button>
              <Button
                className="bg-brand-ink px-5 text-brand-cream hover:bg-brand-ink/90"
                type="submit"
                disabled={!!quickPreview || !!duplicateState || parsing}
              >
                {parsing ? "Smart add…" : "Add task"}
              </Button>
            </div>
          </div>
        </form>
      </Form>
    </div>
  );
}

function AddTaskInlineConvex({
  setShowAddTask,
  parentTask,
  projectId: myProjectId,
  labelId: myLabelId,
  initialTaskName = "",
  dueToday = false,
  autoFocus = false,
  variant = "inline",
}: {
  setShowAddTask: Dispatch<SetStateAction<boolean>>;
  parentTask?: Doc<"todos">;
  projectId?: Id<"projects">;
  labelId?: Id<"labels">;
  initialTaskName?: string;
  dueToday?: boolean;
  autoFocus?: boolean;
  variant?: "inline" | "dialog";
}) {
  const { toast } = useToast();
  const { preferences } = usePreferences();
  const neon = false;
  const convexProjects = useQuery(api.queries.projects.getProjects);
  const convexLabels = useQuery(api.queries.labels.getLabels);
  const convexDefaultProject = useQuery(api.queries.projects.getDefaultProject);
  const convexDefaultLabel = useQuery(api.queries.labels.getDefaultLabel);
  const projects = convexProjects ?? [];
  const labels = convexLabels ?? [];
  const defaultProject = convexDefaultProject;
  const defaultLabel = convexDefaultLabel;
  const taskNameRef = useRef<HTMLInputElement | null>(null);

  const labelId = myLabelId || parentTask?.labelId || defaultLabel?._id || "";
  const priority = parentTask?.priority?.toString() || "2";
  const parentId = parentTask?._id;
  const projectId =
    myProjectId || parentTask?.projectId || defaultProject?._id || "";

  const createASubTodoEmbeddings = useAction(
    api.queries.subTodos.createSubTodoAndEmbeddings,
  );
  const createTodoEmbeddings = useAction(
    api.queries.todos.createTodoAndEmbeddings,
  );
  const parseQuickAdd = useAction(api.smart.quickAdd.parse);
  const checkDuplicates = useAction(api.smart.duplicates.check);
  const suggestMeta = useAction(api.smart.suggest.meta);

  const initialDue = (() => {
    if (dueToday) {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      return today;
    }
    return new Date();
  })();

  const defaultValues = {
    taskName: initialTaskName,
    description: "",
    priority,
    dueDate: initialDue,
    projectId,
    labelId,
  };

  const form = useForm<FormValues>({
    resolver: zodResolver(FormSchema),
    defaultValues,
  });

  const [quickPreview, setQuickPreview] = useState<QuickAddPreviewData | null>(
    null,
  );
  const [parsing, setParsing] = useState(false);
  const [confirmingQuick, setConfirmingQuick] = useState(false);
  const [duplicateState, setDuplicateState] = useState<{
    severity: "similar" | "likely";
    matches: { id: string; title: string; score: number }[];
    pending: FormValues;
  } | null>(null);
  const [metaSuggestion, setMetaSuggestion] = useState<{
    projectId: string | null;
    labelId: string | null;
    priority: number | null;
    projectName?: string | null;
    labelName?: string | null;
    support: number;
  } | null>(null);
  const suggestTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suggestSeq = useRef(0);

  useEffect(() => {
    if (projectId && !form.getValues("projectId")) {
      form.setValue("projectId", projectId);
    }
    if (labelId && !form.getValues("labelId")) {
      form.setValue("labelId", labelId);
    }
  }, [form, projectId, labelId]);

  useEffect(() => {
    if (initialTaskName) {
      form.setValue("taskName", initialTaskName);
    }
  }, [form, initialTaskName]);

  useEffect(() => {
    if (!autoFocus) return undefined;
    const id = window.setTimeout(() => {
      taskNameRef.current?.focus();
    }, 50);
    return () => window.clearTimeout(id);
  }, [autoFocus]);

  useEffect(() => {
    return () => {
      if (suggestTimer.current) clearTimeout(suggestTimer.current);
    };
  }, []);

  const saveTask = async (values: FormValues) => {
    // Calendar picks are local midnight; quick-add may include a clock time.
    const due = values.dueDate;
    const hasClock =
      due.getHours() !== 0 || due.getMinutes() !== 0 || due.getSeconds() !== 0;
    const task = {
      taskName: values.taskName,
      description: values.description,
      priority: toPriorityNumber(values.priority),
      dueDate: hasClock ? due.valueOf() : new Date(formatDate(due)).valueOf(),
      projectId: values.projectId as Id<"projects">,
      labelId: values.labelId as Id<"labels">,
    };

    if (parentId) {
      await createASubTodoEmbeddings({ ...task, parentId });
    } else {
      await createTodoEmbeddings(task);
    }
    toast({
      title: parentId ? "Sub-task added" : "Task added",
      duration: 3000,
    });
    form.reset({
      ...defaultValues,
      taskName: "",
      projectId: form.getValues("projectId") || projectId,
      labelId: form.getValues("labelId") || labelId,
    });
    setQuickPreview(null);
    setDuplicateState(null);
    setMetaSuggestion(null);
    if (variant === "dialog") {
      setShowAddTask(false);
    }
  };

  const runDuplicateGate = async (values: FormValues) => {
    // Sub-tasks skip duplicate search against top-level todos for now.
    if (parentId || !preferences.duplicateDetection) {
      await saveTask(values);
      return;
    }
    try {
      const result = await checkDuplicates({ title: values.taskName });
      const matches = result.matches;
      if (result.severity === "none" || matches.length === 0) {
        await saveTask(values);
        return;
      }
      setDuplicateState({
        severity: result.severity as "similar" | "likely",
        matches,
        pending: values,
      });
    } catch {
      // If the check fails (rate limit / Gemini), still allow add.
      await saveTask(values);
    }
  };

  const mergeParsedIntoValues = (
    values: FormValues,
    parsed: {
      title: string;
      dueDate: number | null;
      priority: number | null;
      projectId: string | null;
      labelId: string | null;
    },
  ): FormValues => ({
    taskName: parsed.title.trim() || values.taskName,
    description: values.description,
    dueDate: parsed.dueDate ? new Date(parsed.dueDate) : values.dueDate,
    priority:
      parsed.priority != null
        ? getPriorityString(parsed.priority)
        : values.priority,
    projectId: parsed.projectId || values.projectId,
    labelId: parsed.labelId || values.labelId,
  });

  async function onSubmit(values: FormValues) {
    if (!values.projectId || !values.labelId) {
      return;
    }
    try {
      // Quick add: when AI helpers are on, parse NL first then save.
      // Fall back to plain text if parse is off or fails.
      if (!parentId && preferences.autoSuggestOnNewTasks) {
        setParsing(true);
        try {
          const parsed = await parseQuickAdd({
                text: values.taskName,
                tzOffsetMinutes: new Date().getTimezoneOffset(),
              });
          if (parsed.title.trim()) {
            const merged = mergeParsedIntoValues(values, parsed);
            form.setValue("taskName", merged.taskName);
            form.setValue("dueDate", merged.dueDate);
            form.setValue("priority", merged.priority);
            form.setValue("projectId", merged.projectId);
            form.setValue("labelId", merged.labelId);
            await runDuplicateGate(merged);
            return;
          }
        } catch {
          // Fall through to plain save.
        } finally {
          setParsing(false);
        }
      }
      await runDuplicateGate(values);
    } catch {
      toast({
        title: "Couldn't add the task. Please try again.",
        duration: 3000,
      });
    }
  }

  const handleParse = async () => {
    const text = form.getValues("taskName");
    if (!text.trim()) {
      toast({ title: "Type a task first", duration: 2000 });
      return;
    }
    if (!preferences.autoSuggestOnNewTasks) {
      toast({
        title: "Smart add is off in Settings",
        duration: 3000,
      });
      return;
    }
    setParsing(true);
    try {
      const parsed = await parseQuickAdd({
            text,
            tzOffsetMinutes: new Date().getTimezoneOffset(),
          });
      if (!parsed.title.trim()) {
        toast({
          title: "Couldn't find a task title in that text",
          duration: 3000,
        });
        return;
      }
      setQuickPreview({
        title: parsed.title,
        dueDate: parsed.dueDate,
        priority: parsed.priority,
        projectId: parsed.projectId,
        projectName: parsed.projectName,
        labelId: parsed.labelId,
        labelName: parsed.labelName,
        projects:
          "projects" in parsed && Array.isArray(parsed.projects)
            ? parsed.projects
            : [],
        labels:
          "labels" in parsed && Array.isArray(parsed.labels)
            ? parsed.labels
            : [],
      });
      // Prefill the form so "Edit" leaves the user with the parsed fields.
      form.setValue("taskName", parsed.title);
      if (parsed.dueDate) {
        form.setValue("dueDate", new Date(parsed.dueDate));
      }
      if (parsed.priority != null) {
        form.setValue("priority", getPriorityString(parsed.priority));
      }
      if (parsed.projectId) {
        form.setValue("projectId", parsed.projectId);
      }
      if (parsed.labelId) {
        form.setValue("labelId", parsed.labelId);
      }
    } catch {
      toast({
        title: "Couldn't parse that task",
        duration: 3000,
      });
    } finally {
      setParsing(false);
    }
  };

  const confirmQuickAdd = async () => {
    if (!quickPreview) return;
    setConfirmingQuick(true);
    try {
      const values: FormValues = {
        taskName: quickPreview.title,
        description: form.getValues("description") || "",
        dueDate: quickPreview.dueDate
          ? new Date(quickPreview.dueDate)
          : form.getValues("dueDate"),
        priority:
          quickPreview.priority != null
            ? getPriorityString(quickPreview.priority)
            : form.getValues("priority"),
        projectId:
          quickPreview.projectId || form.getValues("projectId") || projectId,
        labelId: quickPreview.labelId || form.getValues("labelId") || labelId,
      };
      await runDuplicateGate(values);
      setQuickPreview(null);
    } catch {
      toast({
        title: "Couldn't add the task. Please try again.",
        duration: 3000,
      });
    } finally {
      setConfirmingQuick(false);
    }
  };

  const scheduleMetaSuggest = (title: string) => {
    if (parentId || quickPreview || !preferences.autoSuggestOnNewTasks) {
      if (!preferences.autoSuggestOnNewTasks) {
        setMetaSuggestion(null);
      }
      return;
    }
    if (suggestTimer.current) clearTimeout(suggestTimer.current);
    const trimmed = title.trim();
    if (trimmed.length < 4) {
      setMetaSuggestion(null);
      return;
    }
    suggestSeq.current += 1;
    const seq = suggestSeq.current;
    suggestTimer.current = setTimeout(async () => {
      try {
        const result = await suggestMeta({ title: trimmed });
        if (seq !== suggestSeq.current) return;
        if (result.support === 0) {
          setMetaSuggestion(null);
          return;
        }
        const convexResult = result as {
          projects?: { id: string; name: string }[];
          labels?: { id: string; name: string }[];
        };
        const projectName = neon
          ? projects.find((p) => p._id === result.projectId)?.name
          : convexResult.projects?.find((p) => p.id === result.projectId)?.name;
        const labelName = neon
          ? labels.find((l) => l._id === result.labelId)?.name
          : convexResult.labels?.find((l) => l.id === result.labelId)?.name;
        setMetaSuggestion({
          projectId: result.projectId,
          labelId: result.labelId,
          priority: result.priority,
          projectName,
          labelName,
          support: result.support,
        });
      } catch {
        // Silent: suggestions are best-effort.
      }
    }, 900);
  };

  const applyMeta = () => {
    if (!metaSuggestion) return;
    if (metaSuggestion.projectId) {
      form.setValue("projectId", metaSuggestion.projectId);
    }
    if (metaSuggestion.labelId) {
      form.setValue("labelId", metaSuggestion.labelId);
    }
    if (metaSuggestion.priority != null) {
      form.setValue("priority", getPriorityString(metaSuggestion.priority));
    }
    setMetaSuggestion(null);
  };

  const isDialog = variant === "dialog";
  // Dialog sits on one paper surface — keep field chrome on that same fill so
  // cream/white nesting and a mismatched footer strip never appear.
  const fieldChrome = isDialog
    ? "border-brand-ink/15 bg-brand-paper hover:bg-brand-ink/5"
    : "border-brand-ink/15 bg-brand-cream/40 hover:bg-brand-ink/5";

  return (
    <div className={cn(isDialog && "min-w-0")}>
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className={cn(
            "space-y-3 rounded-xl border border-brand-ink/10 bg-brand-paper p-3 shadow-soft",
            isDialog && "rounded-none border-0 bg-transparent p-0 shadow-none",
          )}
        >
          <FormField
            control={form.control}
            name="taskName"
            render={({ field }) => (
              <FormItem className="space-y-1.5">
                <FormControl>
                  <div
                    className={cn(
                      "flex min-w-0 items-center gap-2",
                      isDialog ? "flex-nowrap" : "flex-wrap",
                    )}
                  >
                    <Input
                      id="taskName"
                      type="text"
                      placeholder={
                        isDialog
                          ? "Task name or natural language…"
                          : 'Task name, or "call Sam tomorrow 3pm p1 #work"'
                      }
                      className={cn(
                        "min-w-0 flex-1 border-0 bg-transparent font-display text-base font-semibold text-brand-ink shadow-none ring-offset-0 placeholder:text-brand-muted focus-visible:ring-0 focus-visible:ring-offset-0 md:text-lg",
                        isDialog && "h-9 px-0",
                      )}
                      {...field}
                      ref={(element) => {
                        field.ref(element);
                        taskNameRef.current = element;
                      }}
                      onChange={(event) => {
                        field.onChange(event);
                        scheduleMetaSuggest(event.target.value);
                      }}
                    />
                    {!parentId && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className={cn(
                          "h-8 shrink-0 gap-1.5 px-2.5 text-brand-ink sm:px-3",
                          isDialog
                            ? "border-brand-ink/15 bg-brand-paper hover:bg-brand-accent/20"
                            : "border-brand-ink/15 bg-brand-cream/60 hover:bg-brand-accent/20",
                        )}
                        title="Parse natural language into date, time, priority, project, and label"
                        aria-label="Smart add — parse natural language"
                        disabled={parsing || !preferences.autoSuggestOnNewTasks}
                        onClick={handleParse}
                      >
                        <Sparkles
                          className={cn(
                            "h-4 w-4 text-brand-accentDark",
                            parsing && "animate-pulse",
                          )}
                          aria-hidden
                        />
                        Smart add
                      </Button>
                    )}
                    {isDialog ? (
                      <DialogClose
                        type="button"
                        aria-label="Close"
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-brand-muted transition-colors hover:bg-brand-ink/5 hover:text-brand-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-offset-2 focus-visible:ring-offset-brand-paper"
                      >
                        <X className="h-4 w-4" aria-hidden />
                      </DialogClose>
                    ) : null}
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          {quickPreview && (
            <QuickAddPreview
              data={quickPreview}
              confirming={confirmingQuick}
              onCancel={() => setQuickPreview(null)}
              onConfirm={confirmQuickAdd}
            />
          )}

          {duplicateState && (
            <DuplicateWarning
              severity={duplicateState.severity}
              matches={duplicateState.matches}
              onDismiss={() => setDuplicateState(null)}
              onAddAnyway={async () => {
                const { pending } = duplicateState;
                setDuplicateState(null);
                try {
                  await saveTask(pending);
                } catch {
                  toast({
                    title: "Couldn't add the task. Please try again.",
                    duration: 3000,
                  });
                }
              }}
            />
          )}

          {metaSuggestion && !quickPreview && !duplicateState && (
            <MetaSuggestions
              suggestion={metaSuggestion}
              onApply={applyMeta}
              onDismiss={() => setMetaSuggestion(null)}
            />
          )}

          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormControl>
                  <div className="flex items-start gap-2">
                    <Text
                      className="mt-2.5 h-4 w-4 text-brand-accentDark"
                      aria-hidden
                    />
                    <Textarea
                      id="description"
                      placeholder="Description"
                      className={cn(
                        "resize-none border-brand-ink/10",
                        isDialog
                          ? "bg-brand-paper focus-visible:ring-brand-accent"
                          : "bg-brand-cream/40",
                      )}
                      {...field}
                    />
                  </div>
                </FormControl>
              </FormItem>
            )}
          />
          <div className="flex flex-wrap gap-3">
            <FormField
              control={form.control}
              name="dueDate"
              render={({ field }) => (
                <FormItem className="flex flex-col">
                  <Popover>
                    <PopoverTrigger asChild>
                      <FormControl>
                        <Button
                          variant="outline"
                          className={cn(
                            "flex gap-2 pl-3 font-normal",
                            fieldChrome,
                            !field.value && "text-brand-muted",
                          )}
                        >
                          <CalendarIcon className="h-4 w-4 text-brand-accentDark" />
                          {field.value ? (
                            <span className="font-mono text-sm text-brand-ink">
                              {formatDueDateTime(field.value)}
                            </span>
                          ) : (
                            <span>Pick a date</span>
                          )}
                        </Button>
                      </FormControl>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={field.value}
                        onSelect={field.onChange}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="priority"
              render={({ field }) => (
                <FormItem>
                  <Select
                    onValueChange={field.onChange}
                    value={
                      field.value in priorityMap
                        ? field.value
                        : getPriorityString(
                            parseInt(field.value || priority, 10),
                          )
                    }
                  >
                    <FormControl>
                      <SelectTrigger className={cn("gap-2", fieldChrome)}>
                        <List className="h-4 w-4 text-brand-accentDark" />
                        <SelectValue placeholder="Select a Priority" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {Object.entries(priorityMap).map(([key, value]) => (
                        <SelectItem key={key} value={key}>
                          {getPriorityLabel(value)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="labelId"
              render={({ field }) => (
                <FormItem>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger className={cn("gap-2", fieldChrome)}>
                        <Tag className="h-4 w-4 text-brand-accentDark" />
                        <SelectValue placeholder="Select a Label" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {labels.map((label) => (
                        <SelectItem key={label._id} value={label._id}>
                          {label?.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
          <div
            className={cn(
              "flex flex-col gap-2 border-t border-brand-ink/10 pt-3 lg:flex-row lg:items-center lg:justify-between",
              // CardFooter defaults add padding/bg; keep the dialog footer on the
              // same paper fill as the rest of the single surface.
              !isDialog && "rounded-b-xl",
            )}
          >
            <div className="w-full lg:w-1/3">
              <FormField
                control={form.control}
                name="projectId"
                render={({ field }) => (
                  <FormItem>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger className={cn(fieldChrome)}>
                          <Inbox className="h-4 w-4 text-brand-accentDark" />
                          <SelectValue placeholder="Select a Project" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {projects.map((project) => (
                          <SelectItem key={project._id} value={project._id}>
                            {project?.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            <div className="flex gap-2 self-end">
              <Button
                className={cn(
                  "px-5 text-brand-ink",
                  isDialog
                    ? "border-brand-ink/15 bg-brand-paper hover:bg-brand-ink/5"
                    : "border-brand-ink/15 bg-brand-cream/60 hover:bg-brand-ink/5",
                )}
                variant="outline"
                type="button"
                onClick={() => setShowAddTask(false)}
              >
                Cancel
              </Button>
              <Button
                className="bg-brand-ink px-5 text-brand-cream hover:bg-brand-ink/90"
                type="submit"
                disabled={!!quickPreview || !!duplicateState || parsing}
              >
                {parsing ? "Smart add…" : "Add task"}
              </Button>
            </div>
          </div>
        </form>
      </Form>
    </div>
  );
}


export default function AddTaskInline(props: {
  setShowAddTask: Dispatch<SetStateAction<boolean>>;
  parentTask?: Doc<"todos">;
  projectId?: Id<"projects">;
  labelId?: Id<"labels">;
  initialTaskName?: string;
  dueToday?: boolean;
  autoFocus?: boolean;
  variant?: "inline" | "dialog";
}) {
  if (isNeonDataBackend()) return <AddTaskInlineNeon {...props} />;
  return <AddTaskInlineConvex {...props} />;
}

