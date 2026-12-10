"use client";

import { Dispatch, SetStateAction, useEffect } from "react";
import { CalendarIcon, Inbox, List, Tag, Text } from "lucide-react";
import { useAction, useQuery } from "convex/react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";

import { Button } from "@/components/ui/button";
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
import { CardFooter } from "@/components/ui/card";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Doc, Id } from "@/convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import { cn } from "@/lib/utils";
import { formatDate } from "@/utils/date";
import { priorityMap, getPriorityLabel } from "@/utils";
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

export default function AddTaskInline({
  setShowAddTask,
  parentTask,
  projectId: myProjectId,
}: {
  setShowAddTask: Dispatch<SetStateAction<boolean>>;
  parentTask?: Doc<"todos">;
  projectId?: Id<"projects">;
}) {
  const { toast } = useToast();
  const projects = useQuery(api.queries.projects.getProjects) ?? [];
  const labels = useQuery(api.queries.labels.getLabels) ?? [];
  const defaultProject = useQuery(api.queries.projects.getDefaultProject);
  const defaultLabel = useQuery(api.queries.labels.getDefaultLabel);

  const labelId = parentTask?.labelId || defaultLabel?._id || "";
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

  const defaultValues = {
    taskName: "",
    description: "",
    priority,
    dueDate: new Date(),
    projectId,
    labelId,
  };

  const form = useForm<z.infer<typeof FormSchema>>({
    resolver: zodResolver(FormSchema),
    defaultValues,
  });

  // The default project/label are looked up from Convex, so they may arrive
  // after the first render. Fill them in unless the user already picked one.
  useEffect(() => {
    if (projectId && !form.getValues("projectId")) {
      form.setValue("projectId", projectId);
    }
    if (labelId && !form.getValues("labelId")) {
      form.setValue("labelId", labelId);
    }
  }, [form, projectId, labelId]);

  async function onSubmit(values: z.infer<typeof FormSchema>) {
    const { taskName, description, dueDate } = values;
    const selectedPriority = values.priority;
    const selectedProjectId = values.projectId;
    const selectedLabelId = values.labelId;

    if (!selectedProjectId || !selectedLabelId) {
      return;
    }

    const task = {
      taskName,
      description,
      priority: toPriorityNumber(selectedPriority),
      dueDate: new Date(formatDate(dueDate)).valueOf(),
      projectId: selectedProjectId as Id<"projects">,
      labelId: selectedLabelId as Id<"labels">,
    };

    try {
      if (parentId) {
        await createASubTodoEmbeddings({ ...task, parentId });
      } else {
        await createTodoEmbeddings(task);
      }
      toast({
        title: parentId ? "Sub-task added" : "Task added",
        duration: 3000,
      });
      form.reset({ ...defaultValues });
    } catch {
      toast({
        title: "Couldn't add the task. Please try again.",
        duration: 3000,
      });
    }
  }
  return (
    <div>
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="space-y-2 border-2 p-2 border-gray-200 my-2 rounded-xl px-3 pt-4 border-foreground/20"
        >
          <FormField
            control={form.control}
            name="taskName"
            render={({ field }) => (
              <FormItem>
                <FormControl>
                  <Input
                    id="taskName"
                    type="text"
                    placeholder="Enter your Task name"
                    className="border-0 font-semibold text-lg"
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="description"
            render={({ field }) => (
              <FormItem>
                <FormControl>
                  <div className="flex items-start gap-2">
                    <Text className="h-4 w-4 text-primary" />
                    <Textarea
                      id="description"
                      placeholder="Description"
                      className="resize-none"
                      {...field}
                    />
                  </div>
                </FormControl>
              </FormItem>
            )}
          />
          <div className="flex gap-4">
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
                            !field.value && "text-muted-foreground",
                          )}
                        >
                          <CalendarIcon className="h-4 w-4 text-primary" />
                          {field.value ? (
                            format(field.value, "PPP")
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
                    defaultValue={getPriorityString(parseInt(priority, 10))}
                  >
                    <FormControl>
                      <SelectTrigger className="gap-2">
                        <List className="h-4 w-4 text-primary" />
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
                      <SelectTrigger className="gap-2">
                        <Tag className="h-4 w-4 text-primary" />
                        <SelectValue placeholder="Select a Label" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {labels.map((label: Doc<"labels">) => (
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
          <CardFooter className="flex-col lg:flex-row lg:justify-between gap-2 border-t-2 p-0 pt-3">
            <div className="w-full lg:w-1/3">
              <FormField
                control={form.control}
                name="projectId"
                render={({ field }) => (
                  <FormItem>
                    <Select onValueChange={field.onChange} value={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <Inbox className="h-4 w-4 text-primary" />
                          <SelectValue placeholder="Select a Project" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {projects.map((project: Doc<"projects">) => (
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
            <div className="flex gap-3 self-end">
              <Button
                className="bg-gray-300/40 text-gray-950 px-6 hover:bg-gray-300"
                variant="outline"
                onClick={() => setShowAddTask(false)}
              >
                Cancel
              </Button>
              <Button className="px-6" type="submit">
                Add task
              </Button>
            </div>
          </CardFooter>
        </form>
      </Form>
    </div>
  );
}
