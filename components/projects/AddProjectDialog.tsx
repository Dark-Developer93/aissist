import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Dialog, DialogTrigger } from "../ui/dialog";
import AddProjectDialogContent from "./AddProjectDialogContent";

const AddProjectDialog = () => {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          type="button"
          size="sm"
          className="gap-1.5 bg-brand-ink text-brand-cream hover:bg-brand-ink/90"
        >
          <Plus className="h-4 w-4" aria-hidden />
          New project
        </Button>
      </DialogTrigger>
      <AddProjectDialogContent />
    </Dialog>
  );
};

export default AddProjectDialog;
