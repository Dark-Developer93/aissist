import { CircleCheckBig } from "lucide-react";

const CompletedTodos = ({ totalTodos }: { totalTodos: number }) => {
  return (
    <div className="mt-2 flex items-center gap-2 rounded-lg border border-dashed border-brand-ink/10 bg-brand-cream/50 px-3 py-2.5 text-sm text-brand-muted">
      <CircleCheckBig className="h-4 w-4 text-brand-accentDark" aria-hidden />
      <span>
        + {totalTodos} completed task{totalTodos === 1 ? "" : "s"}
      </span>
    </div>
  );
};

export default CompletedTodos;
