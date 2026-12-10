"use client";

import { useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { useAction } from "convex/react";

import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-semibold md:text-2xl">Weekly review</h1>
          <p className="text-sm text-muted-foreground">
            What got done, what slipped, and ideas for next week.
          </p>
        </div>
        <Button
          type="button"
          onClick={run}
          disabled={loading}
          className="gap-2"
        >
          {loading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          {review ? "Refresh" : "Generate review"}
        </Button>
      </div>

      {!review && !loading && (
        <p className="rounded-xl border border-dashed border-foreground/20 p-6 text-sm text-muted-foreground">
          Generate a review of the last 7 days. Stats are computed from your
          tasks; the narrative uses Gemini (rate-limited).
        </p>
      )}

      {review && (
        <div className="space-y-4">
          <p className="text-xs text-muted-foreground">{review.range}</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              ["Done", review.stats.completedCount],
              ["Slipped", review.stats.slippedCount],
              ["Still open", review.stats.openCount],
              ["Created", review.stats.createdCount],
            ].map(([label, value]) => (
              <div
                key={label as string}
                className="rounded-xl border border-foreground/10 p-3"
              >
                <p className="text-[11px] text-muted-foreground">{label}</p>
                <p className="text-2xl font-semibold">{value}</p>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-foreground/10 p-4 space-y-2">
            <h2 className="text-sm font-semibold">Summary</h2>
            <p className="text-sm text-foreground/90 leading-relaxed">
              {review.narrative}
            </p>
            {review.stats.completionRate != null && (
              <p className="text-xs text-muted-foreground">
                Completion vs slipped:{" "}
                {Math.round(review.stats.completionRate * 100)}%
              </p>
            )}
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <section className="rounded-xl border border-foreground/10 p-4">
              <h2 className="text-sm font-semibold mb-2">Completed</h2>
              {review.completed.length === 0 ? (
                <p className="text-sm text-muted-foreground">None this week.</p>
              ) : (
                <ul className="space-y-1.5 text-sm">
                  {review.completed.map((task) => (
                    <li key={task.id} className="truncate">
                      {task.title}
                      {task.projectName ? (
                        <span className="text-muted-foreground">
                          {" "}
                          · {task.projectName}
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </section>
            <section className="rounded-xl border border-foreground/10 p-4">
              <h2 className="text-sm font-semibold mb-2">Slipped</h2>
              {review.slipped.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Nothing overdue. Nice.
                </p>
              ) : (
                <ul className="space-y-1.5 text-sm">
                  {review.slipped.map((task) => (
                    <li key={task.id} className="truncate">
                      {task.title}
                      <span className="text-muted-foreground">
                        {" "}
                        · due {formatDueDateTime(task.dueDate)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          <section className="rounded-xl border border-primary/20 bg-primary/5 p-4">
            <h2 className="text-sm font-semibold mb-2">Next week</h2>
            <ul className="list-disc pl-5 space-y-1 text-sm">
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
