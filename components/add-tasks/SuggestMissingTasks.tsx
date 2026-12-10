import React, { useState } from "react";
import { Loader2 } from "lucide-react";
import { useAction, useQuery } from "convex/react";

import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import type { SuggestedItem } from "@/convex/lib/suggestParse";
import { useToast } from "@/hooks/use-toast";
import { isNeonDataBackend } from "@/lib/data/backend";
import { neonApi } from "@/lib/query/api-client";
import {
  useCreateSubTodoMutation,
  useCreateTodoMutation,
  useNeonDefaultLabel,
} from "@/lib/query/hooks";
import { Button } from "../ui/button";

type DraftSuggestion = SuggestedItem & {
  key: string;
  include: boolean;
};

type SuggestMissingTasksProps = {
  projectId: Id<"projects"> | string;
  isSubTask?: boolean;
  taskName?: string;
  description?: string;
  parentId?: Id<"todos"> | string;
};

function SuggestMissingTasksView({
  isSubTask,
  isLoading,
  isSaving,
  drafts,
  defaultLabelReady,
  onSuggest,
  onConfirm,
  onDiscard,
  setDrafts,
}: {
  isSubTask: boolean;
  isLoading: boolean;
  isSaving: boolean;
  drafts: DraftSuggestion[] | null;
  defaultLabelReady: boolean;
  onSuggest: () => void;
  onConfirm: () => void;
  onDiscard: () => void;
  setDrafts: React.Dispatch<React.SetStateAction<DraftSuggestion[] | null>>;
}) {
  const selected = drafts?.filter((draft) => draft.include) ?? [];

  return (
    <div className="space-y-3">
      <Button
        variant="outline"
        type="button"
        disabled={isLoading || isSaving}
        onClick={onSuggest}
        className="border-brand-ink/15 bg-brand-paper text-brand-accentDark hover:bg-brand-accent/10 hover:text-brand-accentDark"
      >
        {isLoading ? (
          <div className="flex gap-2">
            Suggesting tasks
            <Loader2 className="h-5 w-5 animate-spin text-brand-accentDark" />
          </div>
        ) : (
          `Suggest missing ${isSubTask ? "sub-tasks" : "tasks"}`
        )}
      </Button>

      {drafts && (
        <div className="space-y-3 rounded-xl border border-brand-ink/10 bg-brand-paper p-3 shadow-soft">
          <p className="text-sm text-brand-muted">
            Review the suggestions below. Nothing is saved until you confirm.
          </p>
          <ul className="space-y-2" aria-label="Suggested tasks">
            {drafts.map((draft, index) => (
              <li key={draft.key} className="flex items-start gap-2 text-sm">
                <input
                  id={`suggest-${draft.key}`}
                  type="checkbox"
                  checked={draft.include}
                  onChange={(event) =>
                    setDrafts((previous) =>
                      (previous ?? []).map((item) =>
                        item.key === draft.key
                          ? { ...item, include: event.target.checked }
                          : item,
                      ),
                    )
                  }
                  className="mt-1 h-4 w-4 rounded-[4px] border-brand-ink/25"
                  aria-label={`Include suggestion ${index + 1}`}
                />
                <label htmlFor={`suggest-${draft.key}`} className="min-w-0">
                  <span className="font-medium text-brand-ink">
                    {draft.taskName}
                  </span>
                  {draft.description ? (
                    <span className="mt-0.5 block text-brand-muted">
                      {draft.description}
                    </span>
                  ) : null}
                </label>
              </li>
            ))}
          </ul>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="ghost"
              disabled={isSaving}
              onClick={onDiscard}
              className="text-brand-muted"
            >
              Discard
            </Button>
            <Button
              type="button"
              disabled={isSaving || selected.length === 0 || !defaultLabelReady}
              onClick={onConfirm}
              className="bg-brand-ink text-brand-cream hover:bg-brand-ink/90"
            >
              {isSaving && (
                <Loader2 aria-hidden className="mr-2 h-4 w-4 animate-spin" />
              )}
              Add {selected.length}{" "}
              {isSubTask
                ? `sub-task${selected.length === 1 ? "" : "s"}`
                : `task${selected.length === 1 ? "" : "s"}`}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

function SuggestMissingTasksConvex({
  projectId,
  isSubTask = false,
  taskName = "",
  description = "",
  parentId,
}: SuggestMissingTasksProps) {
  const [isLoadingSuggestMissingTasks, setIsLoadingSuggestMissingTasks] =
    useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [drafts, setDrafts] = useState<DraftSuggestion[] | null>(null);
  const { toast } = useToast();

  const defaultLabel = useQuery(api.queries.labels.getDefaultLabel);
  const suggestMissingTasks = useAction(
    api.queries.ai.suggestMissingItemsWithAi,
  );
  const suggestMissingSubTasks = useAction(
    api.queries.ai.suggestMissingSubItemsWithAi,
  );
  const createTodoEmbeddings = useAction(
    api.queries.todos.createTodoAndEmbeddings,
  );
  const createSubTodoEmbeddings = useAction(
    api.queries.subTodos.createSubTodoAndEmbeddings,
  );

  const toDrafts = (suggestions: SuggestedItem[]): DraftSuggestion[] =>
    suggestions.map((item, index) => ({
      ...item,
      key: `${index}-${item.taskName}`,
      include: true,
    }));

  const handleSuggest = async () => {
    setIsLoadingSuggestMissingTasks(true);
    setDrafts(null);
    try {
      if (isSubTask) {
        if (!parentId) return;
        const { suggestions } = await suggestMissingSubTasks({
          projectId: projectId as Id<"projects">,
          taskName,
          description,
          parentId: parentId as Id<"todos">,
        });
        if (suggestions.length === 0) {
          toast({
            title: "No suggestions right now. Try again later.",
            duration: 3000,
          });
          return;
        }
        setDrafts(toDrafts(suggestions));
      } else {
        const { suggestions } = await suggestMissingTasks({
          projectId: projectId as Id<"projects">,
        });
        if (suggestions.length === 0) {
          toast({
            title: "No suggestions right now. Try again later.",
            duration: 3000,
          });
          return;
        }
        setDrafts(toDrafts(suggestions));
      }
    } catch (error) {
      toast({
        title:
          error instanceof Error
            ? error.message
            : `Failed to suggest missing ${isSubTask ? "subtasks" : "tasks"}. Please try again later.`,
        duration: 3000,
      });
    } finally {
      setIsLoadingSuggestMissingTasks(false);
    }
  };

  const selected = drafts?.filter((draft) => draft.include) ?? [];

  const handleConfirm = async () => {
    if (!defaultLabel || selected.length === 0) return;
    setIsSaving(true);
    try {
      const dueDate = Date.now();
      if (isSubTask) {
        if (!parentId) throw new Error("Missing parent task");
        await Promise.all(
          selected.map((item) =>
            createSubTodoEmbeddings({
              taskName: item.taskName,
              description: item.description,
              priority: item.priority,
              dueDate,
              projectId: projectId as Id<"projects">,
              labelId: defaultLabel._id,
              parentId: parentId as Id<"todos">,
            }),
          ),
        );
      } else {
        await Promise.all(
          selected.map((item) =>
            createTodoEmbeddings({
              taskName: item.taskName,
              description: item.description,
              priority: item.priority,
              dueDate,
              projectId: projectId as Id<"projects">,
              labelId: defaultLabel._id,
            }),
          ),
        );
      }
      toast({
        title: `Added ${selected.length} ${isSubTask ? "sub-task" : "task"}${selected.length === 1 ? "" : "s"}`,
        duration: 3000,
      });
      setDrafts(null);
    } catch (error) {
      toast({
        title:
          error instanceof Error
            ? error.message
            : "Failed to save suggestions. Please try again.",
        duration: 3000,
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SuggestMissingTasksView
      isSubTask={isSubTask}
      isLoading={isLoadingSuggestMissingTasks}
      isSaving={isSaving}
      drafts={drafts}
      defaultLabelReady={Boolean(defaultLabel)}
      onSuggest={handleSuggest}
      onConfirm={handleConfirm}
      onDiscard={() => setDrafts(null)}
      setDrafts={setDrafts}
    />
  );
}

function SuggestMissingTasksNeon({
  projectId,
  isSubTask = false,
  taskName = "",
  description = "",
  parentId,
}: SuggestMissingTasksProps) {
  const [isLoadingSuggestMissingTasks, setIsLoadingSuggestMissingTasks] =
    useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [drafts, setDrafts] = useState<DraftSuggestion[] | null>(null);
  const { toast } = useToast();
  const defaultLabel = useNeonDefaultLabel();
  const createTodo = useCreateTodoMutation();
  const createSubTodo = useCreateSubTodoMutation();

  const toDrafts = (suggestions: SuggestedItem[]): DraftSuggestion[] =>
    suggestions.map((item, index) => ({
      ...item,
      key: `${index}-${item.taskName}`,
      include: true,
    }));

  const handleSuggest = async () => {
    setIsLoadingSuggestMissingTasks(true);
    setDrafts(null);
    try {
      const result = (await neonApi.ai.suggestMissing(
        isSubTask
          ? {
              mode: "subtasks",
              projectId: String(projectId),
              parentId: parentId ? String(parentId) : undefined,
              context: `${taskName}\n${description}`.trim(),
            }
          : {
              mode: "tasks",
              projectId: String(projectId),
            },
      )) as { items?: SuggestedItem[]; suggestions?: SuggestedItem[] };
      const suggestions = result.items ?? result.suggestions ?? [];
      if (suggestions.length === 0) {
        toast({
          title: "No suggestions right now. Try again later.",
          duration: 3000,
        });
        return;
      }
      setDrafts(toDrafts(suggestions));
    } catch (error) {
      toast({
        title:
          error instanceof Error
            ? error.message
            : `Failed to suggest missing ${isSubTask ? "subtasks" : "tasks"}. Please try again later.`,
        duration: 3000,
      });
    } finally {
      setIsLoadingSuggestMissingTasks(false);
    }
  };

  const selected = drafts?.filter((draft) => draft.include) ?? [];

  const handleConfirm = async () => {
    if (!defaultLabel.data || selected.length === 0) return;
    setIsSaving(true);
    try {
      const dueDate = Date.now();
      const labelId = defaultLabel.data._id;
      if (isSubTask) {
        if (!parentId) throw new Error("Missing parent task");
        await Promise.all(
          selected.map((item) =>
            createSubTodo.mutateAsync({
              taskName: item.taskName,
              description: item.description,
              priority: item.priority,
              dueDate,
              projectId: String(projectId),
              labelId,
              parentId: String(parentId),
            }),
          ),
        );
      } else {
        await Promise.all(
          selected.map((item) =>
            createTodo.mutateAsync({
              taskName: item.taskName,
              description: item.description,
              priority: item.priority,
              dueDate,
              projectId: String(projectId),
              labelId,
            }),
          ),
        );
      }
      toast({
        title: `Added ${selected.length} ${isSubTask ? "sub-task" : "task"}${selected.length === 1 ? "" : "s"}`,
        duration: 3000,
      });
      setDrafts(null);
    } catch (error) {
      toast({
        title:
          error instanceof Error
            ? error.message
            : "Failed to save suggestions. Please try again.",
        duration: 3000,
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <SuggestMissingTasksView
      isSubTask={isSubTask}
      isLoading={isLoadingSuggestMissingTasks}
      isSaving={isSaving}
      drafts={drafts}
      defaultLabelReady={Boolean(defaultLabel.data)}
      onSuggest={handleSuggest}
      onConfirm={handleConfirm}
      onDiscard={() => setDrafts(null)}
      setDrafts={setDrafts}
    />
  );
}

export default function SuggestMissingTasks(props: SuggestMissingTasksProps) {
  if (isNeonDataBackend()) return <SuggestMissingTasksNeon {...props} />;
  return <SuggestMissingTasksConvex {...props} />;
}
