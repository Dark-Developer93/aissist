import Link from "next/link";
import { CheckCircle2, Circle, FileText } from "lucide-react";

import type { SourceRef } from "@/convex/lib/assistant/protocol";

const ICON_CLASS = "mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-muted";

function SourceIcon({ source }: { source: SourceRef }) {
  if (source.isCompleted) {
    return <CheckCircle2 aria-label="Done" className={ICON_CLASS} />;
  }
  if (source.target === "subtask") {
    return <FileText aria-label="Sub-task" className={ICON_CLASS} />;
  }
  return <Circle aria-label="Open" className={ICON_CLASS} />;
}

export function sourceHref(source: SourceRef): string {
  const anchor = source.target === "subtask" ? source.parentId : source.id;
  return `/loggedin/projects/${source.projectId}${anchor ? `#task-${anchor}` : ""}`;
}

const SourceList = ({
  sources,
  onNavigate,
}: {
  sources: SourceRef[];
  onNavigate?: () => void;
}) => {
  if (sources.length === 0) return null;
  const cited = sources.filter((source) => source.cited);
  const shown = cited.length > 0 ? cited : sources;
  return (
    <div className="mt-3 border-t border-brand-ink/10 pt-2">
      <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-brand-muted">
        {cited.length > 0 ? "Sources" : "Related tasks"}
      </p>
      <ol className="space-y-1">
        {shown.map((source) => (
          <li key={source.id}>
            <Link
              href={sourceHref(source)}
              onClick={onNavigate}
              className="group flex items-start gap-2 rounded-md px-1.5 py-1 text-xs text-brand-ink hover:bg-brand-cream focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent"
            >
              <span className="mt-px font-mono text-brand-accentDark">
                [{source.index}]
              </span>
              <SourceIcon source={source} />
              <span className="min-w-0">
                <span className="break-words group-hover:underline">
                  {source.title}
                </span>
                {source.parentTitle && (
                  <span className="block truncate text-brand-muted">
                    in {source.parentTitle}
                  </span>
                )}
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </div>
  );
};

export default SourceList;
