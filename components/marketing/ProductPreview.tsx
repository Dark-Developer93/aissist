import { Check, Inbox, Search } from "lucide-react";

import { cn } from "@/lib/utils";

type PreviewPriority = "highest" | "medium" | "low";

interface PreviewTask {
  name: string;
  due: string;
  priority: PreviewPriority;
  done?: boolean;
  aiSuggested?: boolean;
}

const tasks: PreviewTask[] = [
  { name: "Draft onboarding email flow", due: "Today", priority: "highest" },
  {
    name: "Review PR #142 — search embeddings",
    due: "Today",
    priority: "medium",
  },
  { name: "Write Q3 roadmap doc", due: "Tomorrow", priority: "medium" },
  {
    name: "Sync with design on mobile nav",
    due: "Fri",
    priority: "low",
    aiSuggested: true,
  },
  {
    name: "Set up Convex auth adapter",
    due: "Mon",
    priority: "medium",
    done: true,
  },
];

const priorityStyles: Record<PreviewPriority, string> = {
  highest: "bg-red-500/10 text-red-600",
  medium: "bg-brand-ink/5 text-brand-ink",
  low: "bg-brand-ink/5 text-brand-muted",
};

const priorityLabel: Record<PreviewPriority, string> = {
  highest: "Highest",
  medium: "Medium",
  low: "Low",
};

/**
 * A static, built-in-code replica of the real "Inbox" view from the app
 * (see components/todos/Task.tsx), used as the hero visual. It is purely
 * decorative — the real, interactive version lives behind sign-in — so the
 * whole region is hidden from assistive tech.
 */
export function ProductPreview() {
  return (
    <div
      aria-hidden="true"
      className="relative mx-auto w-full min-w-0 max-w-md select-none"
    >
      <div className="absolute -bottom-2 -right-2 h-full w-full rounded-2xl border border-brand-cream/15 bg-brand-ink/40 sm:-bottom-3 sm:-right-3" />
      <div className="relative overflow-hidden rounded-2xl border border-black/5 bg-white shadow-2xl shadow-black/30">
        <div className="flex items-center justify-between border-b border-black/5 px-4 py-3.5 sm:px-5 sm:py-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-brand-ink">
            <Inbox className="h-4 w-4 text-brand-accentDark" />
            Inbox
          </div>
          <div className="flex items-center gap-2 text-brand-muted">
            <Search className="h-4 w-4" />
            <span className="h-6 w-6 rounded-full bg-brand-cream" />
          </div>
        </div>

        <ul className="flex flex-col divide-y divide-black/5">
          {tasks.map((task) => (
            <li
              key={task.name}
              className="flex items-start gap-2.5 px-4 py-3 sm:gap-3 sm:px-5 sm:py-3.5"
            >
              <span
                className={cn(
                  "mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border",
                  task.done
                    ? "border-brand-ink/20 bg-brand-ink/10"
                    : "border-brand-ink/25",
                )}
              >
                {task.done && <Check className="h-3 w-3 text-brand-ink/60" />}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={cn(
                      "min-w-0 text-sm text-brand-ink [overflow-wrap:anywhere] sm:truncate",
                      task.done && "text-brand-ink/35 line-through",
                    )}
                  >
                    {task.name}
                  </span>
                  {task.aiSuggested && (
                    <span className="shrink-0 rounded-full bg-brand-accentLight/40 px-1.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wide text-brand-accentDark">
                      AI
                    </span>
                  )}
                </div>
                <span className="font-mono text-[11px] text-brand-muted">
                  {task.due}
                </span>
              </div>
              <span
                className={cn(
                  "shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-medium sm:px-2 sm:text-[11px]",
                  priorityStyles[task.priority],
                )}
              >
                {priorityLabel[task.priority]}
              </span>
            </li>
          ))}
        </ul>

        <div className="flex items-center justify-between gap-2 border-t border-black/5 bg-brand-cream/60 px-4 py-3 sm:px-5">
          <span className="font-mono text-[11px] text-brand-muted">
            4 open · 1 done
          </span>
          <span className="rounded-md border border-brand-ink/10 bg-white px-2.5 py-1 text-[11px] font-medium text-brand-accentDark">
            Suggest missing tasks
          </span>
        </div>
      </div>
    </div>
  );
}

export default ProductPreview;
