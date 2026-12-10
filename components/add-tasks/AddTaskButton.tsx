import { Plus } from "lucide-react";

const AddTaskButton = ({
  onClick,
  title,
}: {
  onClick: () => void;
  title: string;
}) => {
  return (
    <button
      type="button"
      className="group flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left transition-colors hover:bg-brand-ink/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
      onClick={onClick}
    >
      <span className="flex h-6 w-6 items-center justify-center rounded-md bg-brand-accent/20 text-brand-accentDark transition-colors group-hover:bg-brand-accent group-hover:text-brand-ink">
        <Plus className="h-4 w-4" aria-hidden />
      </span>
      <span className="text-sm font-medium text-brand-muted transition-colors group-hover:text-brand-ink">
        {title}
      </span>
    </button>
  );
};

export default AddTaskButton;
