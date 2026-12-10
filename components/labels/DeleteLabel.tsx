"use client";

import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { useMutation } from "convex/react";

import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import ConfirmationDialog from "@/components/confirmation-dialog/ConfirmationDialog";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";

export default function DeleteLabel({ labelId }: { labelId: Id<"labels"> }) {
  const router = useRouter();
  const { toast } = useToast();
  const deleteLabel = useMutation(api.queries.labels.deleteLabel);

  const handleDelete = async () => {
    try {
      const deleted = await deleteLabel({ labelId });
      if (!deleted) {
        toast({
          title: "Couldn't delete the label. Please try again.",
          duration: 3000,
        });
        return;
      }
      toast({
        title: "Label deleted. Tasks were moved to Get Started.",
        duration: 3000,
      });
      router.push("/loggedin/filter-labels");
    } catch {
      toast({
        title: "Couldn't delete the label. Please try again.",
        duration: 3000,
      });
    }
  };

  return (
    <ConfirmationDialog
      triggerButton={
        <Button type="button" variant="ghost" className="group">
          <Trash2 className="h-4 w-4 transition-colors group-hover:text-red-600 dark:group-hover:text-red-400" />
        </Button>
      }
      title="Delete this label?"
      description="Tasks keep their content. They are moved to the default Get Started label. This cannot be undone."
      onConfirm={handleDelete}
    />
  );
}
