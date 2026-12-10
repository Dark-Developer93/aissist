import React, { useState } from "react";
import { Loader2 } from "lucide-react";
import { useAction } from "convex/react";

import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { useToast } from "@/hooks/use-toast";
import { Button } from "../ui/button";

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
  const { toast } = useToast();

  // No client-side retry: the Convex actions already retry Gemini with
  // backoff and fall back to a second model. Retrying the whole action here
  // could re-create tasks that a partially successful run already saved.
  const suggestMissingTasks = useAction(
    api.queries.ai.suggestMissingItemsWithAi,
  );
  const suggestMissingSubTasks = useAction(
    api.queries.ai.suggestMissingSubItemsWithAi,
  );

  const handleMissingTasks = async () => {
    setIsLoadingSuggestMissingTasks(true);
    try {
      await suggestMissingTasks({ projectId });
      toast({
        title: "Successfully suggested missing tasks",
        duration: 3000,
      });
    } catch {
      toast({
        title: "Failed to suggest missing tasks. Please try again later.",
        duration: 3000,
      });
    } finally {
      setIsLoadingSuggestMissingTasks(false);
    }
  };

  const handleMissingSubTasks = async () => {
    setIsLoadingSuggestMissingTasks(true);
    try {
      if (parentId) {
        await suggestMissingSubTasks({
          projectId,
          taskName,
          description,
          parentId,
        });
        toast({
          title: "Successfully suggested missing subtasks",
          duration: 3000,
        });
      }
    } catch {
      toast({
        title: "Failed to suggest missing subtasks. Please try again later.",
        duration: 3000,
      });
    } finally {
      setIsLoadingSuggestMissingTasks(false);
    }
  };

  return (
    <Button
      variant="outline"
      type="button"
      disabled={isLoadingSuggestMissingTasks}
      onClick={isSubTask ? handleMissingSubTasks : handleMissingTasks}
    >
      {isLoadingSuggestMissingTasks ? (
        <div className="flex gap-2">
          Suggesting tasks
          <Loader2 className="h-5 w-5 text-primary animate-spin" />
        </div>
      ) : (
        `Suggest missing ${isSubTask ? "sub-tasks" : "tasks"}`
      )}
    </Button>
  );
}
