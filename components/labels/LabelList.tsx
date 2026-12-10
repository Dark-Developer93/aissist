"use client";

import Link from "next/link";
import { Tag } from "lucide-react";
import { useQuery } from "convex/react";

import { api } from "@/convex/_generated/api";
import { Doc } from "@/convex/_generated/dataModel";
import Loading from "@/components/loading/Loading";
import { PageHeader } from "@/components/ui/page-header";
import AddLabelDialog from "@/components/labels/AddLabelDialog";
import { quickFilters } from "@/components/labels/quickFilters";
import { isNeonDataBackend } from "@/lib/data/backend";
import type { LabelDto } from "@/lib/data/types";
import {
  useNeonLabels,
  useNeonOpenCountsByLabel,
} from "@/lib/query/hooks";

function LabelListBody({
  labels,
  openCounts,
}: {
  labels: Array<Doc<"labels"> | LabelDto>;
  openCounts: Record<string, number>;
}) {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Organize"
        title="Filter & Labels"
        description="Jump into common views or browse tasks by label."
        actions={<AddLabelDialog />}
      />

      <section className="space-y-3">
        <h2 className="font-display text-sm font-semibold text-brand-ink">
          Quick filters
        </h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {quickFilters.map((filter) => {
            const Icon = filter.icon;
            return (
              <li key={filter.id}>
                <Link
                  href={filter.href}
                  className="flex items-start gap-3 rounded-xl border border-brand-ink/10 bg-brand-paper px-3.5 py-3 transition-colors hover:bg-brand-ink/[0.02]"
                >
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-ink/5 text-brand-accentDark">
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="block font-display text-base font-medium text-brand-ink">
                      {filter.title}
                    </span>
                    <span className="mt-0.5 block text-sm text-brand-muted">
                      {filter.description}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-sm font-semibold text-brand-ink">
          Labels
        </h2>
        {labels.length === 0 ? (
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-brand-ink/15 px-4 py-14 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-ink/5 text-brand-accentDark">
              <Tag className="h-5 w-5" aria-hidden />
            </div>
            <p className="font-display text-base font-semibold text-brand-ink">
              No labels yet
            </p>
            <p className="max-w-sm text-sm text-brand-muted">
              Create a label to tag related tasks across projects.
            </p>
          </div>
        ) : (
          <ul className="surface-paper divide-y divide-brand-ink/5">
            {labels.map((label) => {
              const count = openCounts[label._id] ?? 0;
              return (
                <li key={label._id}>
                  <Link
                    href={`/loggedin/filter-labels/${label._id}`}
                    className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-brand-ink/[0.02]"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-ink/5 text-brand-accentDark">
                      <Tag className="h-4 w-4" aria-hidden />
                    </span>
                    <span className="min-w-0 flex-1 font-display text-base font-medium text-brand-ink">
                      {label.name}
                    </span>
                    <span className="font-mono text-sm tabular-nums text-brand-muted">
                      {count}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

function LabelListNeon() {
  const labels = useNeonLabels(true);
  const openCounts = useNeonOpenCountsByLabel(true);

  if (labels.data === undefined || openCounts.data === undefined) {
    return (
      <Loading
        title="Loading filters & labels"
        description="Fetching your labels and quick filters…"
      />
    );
  }

  return (
    <LabelListBody labels={labels.data} openCounts={openCounts.data} />
  );
}

function LabelListConvex() {
  const labels = useQuery(api.queries.labels.getLabels);
  const openCounts = useQuery(api.queries.todos.getOpenTodoCountsByLabel);

  if (labels === undefined || openCounts === undefined) {
    return (
      <Loading
        title="Loading filters & labels"
        description="Fetching your labels and quick filters…"
      />
    );
  }

  return <LabelListBody labels={labels} openCounts={openCounts} />;
}

export default function LabelList() {
  if (isNeonDataBackend()) return <LabelListNeon />;
  return <LabelListConvex />;
}
