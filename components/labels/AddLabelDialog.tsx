import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogTrigger } from "@/components/ui/dialog";
import AddLabelDialogContent from "./AddLabelDialogContent";

const AddLabelDialog = () => {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          type="button"
          size="sm"
          className="gap-1.5 bg-brand-ink text-brand-cream hover:bg-brand-ink/90"
        >
          <Plus className="h-4 w-4" aria-hidden />
          Add label
        </Button>
      </DialogTrigger>
      <AddLabelDialogContent />
    </Dialog>
  );
};

export default AddLabelDialog;
