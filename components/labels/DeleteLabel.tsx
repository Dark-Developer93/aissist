"use client";

import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import { useMutation } from "convex/react";

import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import ConfirmationDialog from "@/components/confirmation-dialog/ConfirmationDialog";
import { api } from "@/convex/_generated/api";
import { Id } from "@/convex/_generated/dataModel";
import { isNeonDataBackend } from "@/lib/data/backend";
import { useDeleteLabelMutation } from "@/lib/query/hooks";

function DeleteLabelButton({ onDelete }: { onDelete: () => Promise<boolean> }) {
  const router = useRouter();
  const { toast } = useToast();

  const handleDelete = async () => {
    try {
      const deleted = await onDelete();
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

function DeleteLabelNeon({ labelId }: { labelId: string }) {
  const deleteLabel = useDeleteLabelMutation();
  return (
    <DeleteLabelButton
      onDelete={async () => {
        await deleteLabel.mutateAsync(labelId);
        return true;
      }}
    />
  );
}

function DeleteLabelConvex({ labelId }: { labelId: Id<"labels"> }) {
  const deleteLabel = useMutation(api.queries.labels.deleteLabel);
  return (
    <DeleteLabelButton
      onDelete={async () => {
        const deleted = await deleteLabel({ labelId });
        return Boolean(deleted);
      }}
    />
  );
}

export default function DeleteLabel({
  labelId,
}: {
  labelId: Id<"labels"> | string;
}) {
  if (isNeonDataBackend()) {
    return <DeleteLabelNeon labelId={String(labelId)} />;
  }
  return <DeleteLabelConvex labelId={labelId as Id<"labels">} />;
}
