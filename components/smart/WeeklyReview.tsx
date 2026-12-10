"use client";

import { useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { useAction } from "convex/react";

import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/page-header";
import { useToast } from "@/hooks/use-toast";
import { formatDueDateTime } from "@/utils";

interface ReviewResult {
  range: string;
  stats: {
    completedCount: number;
    slippedCount: number;
    openCount: number;
    createdCount: number;
    completionRate: number | null;
  };
  completed: { id: string; title: string; projectName?: string }[];
  slipped: {
    id: string;
    title: string;
    dueDate: number;
    projectName?: string;
  }[];
  narrative: string;
  suggestions: string[];
}

export default function WeeklyReview() {
  const { toast } = useToast();
  const generate = useAction(api.smart.weeklyReview.generate);
  const [loading, setLoading] = useState(false);
  const [review, setReview] = useState<ReviewResult | null>(null);

  const run = async () => {
    setLoading(true);
    try {
      const result = await generate({
        tzOffsetMinutes: new Date().getTimezoneOffset(),
      });
      setReview(result);
    } catch {
      toast({
        title: "Couldn't generate the weekly review",
        duration: 4000,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Reflect"
        title="Weekly review"
        description="What got done, what slipped, and ideas for next week."
        actions={
          <Button
            type="button"
            onClick={run}
            disabled={loading}
            className="gap-2 bg-brand-ink text-brand-cream hover:bg-brand-ink/90"
          >
            {loading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RefreshCw className="h-4 w-4" />
            )}
            {review ? "Refresh" : "Generate review"}
          </Button>
        }
      />

      {!review && !loading && (
        <p className="rounded-xl border border-dashed border-brand-ink/15 bg-brand-paper/60 p-6 text-sm text-brand-muted">
          Generate a review of the last 7 days. Stats are computed from your
          tasks; the narrative uses Gemini (rate-limited).
        </p>
      )}

      {review && (
        <div className="space-y-4 animate-fade-up">
          <p className="font-mono text-xs text-brand-muted">{review.range}</p>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              ["Done", review.stats.completedCount],
              ["Slipped", review.stats.slippedCount],
              ["Still open", review.stats.openCount],
              ["Created", review.stats.createdCount],
            ].map(([label, value]) => (
              <div
                key={label as string}
                className="rounded-xl border border-brand-ink/10 bg-brand-paper p-3 shadow-soft"
              >
                <p className="text-eyebrow !tracking-[0.15em]">{label}</p>
                <p className="mt-1 font-display text-2xl font-semibold text-brand-ink">
                  {value}
                </p>
              </div>
            ))}
          </div>

          <div className="space-y-2 rounded-xl border border-brand-ink/10 bg-brand-paper p-4 shadow-soft">
            <h2 className="font-display text-sm font-semibold text-brand-ink">
              Summary
            </h2>
            <p className="text-sm leading-relaxed text-brand-ink/90">
              {review.narrative}
            </p>
            {review.stats.completionRate != null && (
              <p className="text-xs text-brand-muted">
                Completion vs slipped:{" "}
                {Math.round(review.stats.completionRate * 100)}%
              </p>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <section className="rounded-xl border border-brand-ink/10 bg-brand-paper p-4 shadow-soft">
              <h2 className="mb-2 font-display text-sm font-semibold text-brand-ink">
                Completed
              </h2>
              {review.completed.length === 0 ? (
                <p className="text-sm text-brand-muted">None this week.</p>
              ) : (
                <ul className="space-y-1.5 text-sm">
                  {review.completed.map((task) => (
                    <li key={task.id} className="truncate text-brand-ink">
                      {task.title}
                      {task.projectName ? (
                        <span className="text-brand-muted">
                          {" "}
                          · {task.projectName}
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className="rounded-xl border border-brand-ink/10 bg-brand-paper p-4 shadow-soft">
              <h2 className="mb-2 font-display text-sm font-semibold text-brand-ink">
                Slipped
              </h2>
              {review.slipped.length === 0 ? (
                <p className="text-sm text-brand-muted">
                  Nothing overdue. Nice.
                </p>
              ) : (
                <ul className="space-y-1.5 text-sm">
                  {review.slipped.map((task) => (
                    <li key={task.id} className="truncate text-brand-ink">
                      {task.title}
                      <span className="font-mono text-[11px] text-brand-muted">
                        {" "}
                        · due {formatDueDateTime(task.dueDate)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="rounded-xl border border-brand-accent/40 bg-brand-accent/10 p-4">
            <h2 className="mb-2 font-display text-sm font-semibold text-brand-ink">
              Next week
            </h2>
            <ul className="list-disc space-y-1 pl-5 text-sm text-brand-ink/90">
              {review.suggestions.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
