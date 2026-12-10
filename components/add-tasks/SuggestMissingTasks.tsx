import React, { useState } from "react";
import { Loader2 } from "lucide-react";
import { useAction, useQuery } from "convex/react";

import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import type { SuggestedItem } from "@/convex/lib/suggestParse";
import { useToast } from "@/hooks/use-toast";
import { Button } from "../ui/button";

type DraftSuggestion = SuggestedItem & {
  key: string;
  include: boolean;
};

export default function SuggestMissingTasks({
  projectId,
  isSubTask = false,
  taskName = "",
  description = "",
  parentId,
}: {
  projectId: Id<"projects">;
  isSubTask?: boolean;
  taskName?: string;
  description?: string;
  parentId?: Id<"todos">;
}) {
  const [isLoadingSuggestMissingTasks, setIsLoadingSuggestMissingTasks] =
    useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [drafts, setDrafts] = useState<DraftSuggestion[] | null>(null);
  const { toast } = useToast();

  const defaultLabel = useQuery(api.queries.labels.getDefaultLabel);

  // No client-side retry: the Convex actions already retry Gemini with
  // backoff and fall back to a second model.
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

  const handleMissingTasks = async () => {
    setIsLoadingSuggestMissingTasks(true);
    setDrafts(null);
    try {
      const { suggestions } = await suggestMissingTasks({ projectId });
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
            : "Failed to suggest missing tasks. Please try again later.",
        duration: 3000,
      });
    } finally {
      setIsLoadingSuggestMissingTasks(false);
    }
  };

  const handleMissingSubTasks = async () => {
    setIsLoadingSuggestMissingTasks(true);
    setDrafts(null);
    try {
      if (!parentId) {
        return;
      }
      const { suggestions } = await suggestMissingSubTasks({
        projectId,
        taskName,
        description,
        parentId,
      });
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
            : "Failed to suggest missing subtasks. Please try again later.",
        duration: 3000,
      });
    } finally {
      setIsLoadingSuggestMissingTasks(false);
    }
  };

  const selected = drafts?.filter((draft) => draft.include) ?? [];

  const handleConfirm = async () => {
    if (!defaultLabel || selected.length === 0) {
      return;
    }
    setIsSaving(true);
    try {
      const dueDate = Date.now();
      if (isSubTask) {
        if (!parentId) {
          throw new Error("Missing parent task");
        }
        await Promise.all(
          selected.map((item) =>
            createSubTodoEmbeddings({
              taskName: item.taskName,
              description: item.description,
              priority: item.priority,
              dueDate,
              projectId,
              labelId: defaultLabel._id,
              parentId,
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
              projectId,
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
    <div className="space-y-3">
      <Button
        variant="outline"
        type="button"
        disabled={isLoadingSuggestMissingTasks || isSaving}
        onClick={isSubTask ? handleMissingSubTasks : handleMissingTasks}
        className="border-brand-ink/15 bg-brand-paper text-brand-accentDark hover:bg-brand-accent/10 hover:text-brand-accentDark"
      >
        {isLoadingSuggestMissingTasks ? (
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
              onClick={() => setDrafts(null)}
              className="text-brand-muted"
            >
              Discard
            </Button>
            <Button
              type="button"
              disabled={isSaving || selected.length === 0 || !defaultLabel}
              onClick={handleConfirm}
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
