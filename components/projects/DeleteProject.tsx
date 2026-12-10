"use client";

import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { useAction } from "convex/react";

import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import ConfirmationDialog from "@/components/confirmation-dialog/ConfirmationDialog";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";

export default function DeleteProject({
  projectId,
}: {
  projectId: Id<"projects">;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const deleteProjectAndItsTasks = useAction(
    api.queries.projects.deleteProjectAndItsTasks,
  );

  const handleDelete = async () => {
    try {
      await deleteProjectAndItsTasks({ projectId });
      router.push("/loggedin/projects");
    } catch {
      toast({
        title: "Couldn't delete the project. Please try again.",
        duration: 3000,
      });
    }
  };

  return (
    <ConfirmationDialog
      triggerButton={
        <Button type="button" variant="ghost" className="group">
          <Trash2 className="w-4 h-4 group-hover:text-red-600 transition-colors" />
        </Button>
      }
      title="Are you absolutely sure?"
      description="This action cannot be undone. This will permanently delete this project and all of its tasks."
      onConfirm={handleDelete}
    />
  );
}
