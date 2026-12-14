"use client";

import { type ReactNode, useMemo, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { useAction, useQuery } from "convex/react";

import { api } from "@/convex/_generated/api";
import { Doc, Id } from "@/convex/_generated/dataModel";
import AddTaskDialog from "@/components/add-tasks/AddTaskDialog";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { PageHeader } from "@/components/ui/page-header";
import { useToast } from "@/hooks/use-toast";
import { formatDueDateTime } from "@/utils";
import { isNeonDataBackend } from "@/lib/data/backend";
import type { TodoDto } from "@/lib/data/types";
import { neonApi } from "@/lib/query/api-client";
import { useNeonTodosByIds } from "@/lib/query/hooks";

interface ReviewTaskSummary {
  id: string;
  title: string;
  projectName?: string;
}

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

type ReviewTodo = Doc<"todos"> | TodoDto;

const reviewTaskButtonClassName =
  "block w-full truncate rounded-md px-1 py-0.5 text-left text-brand-ink transition-colors hover:bg-brand-ink/[0.03] hover:text-brand-accentDark focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-accent focus-visible:ring-offset-1 focus-visible:ring-offset-brand-paper";

function ReviewTaskButton({
  task,
  meta,
  onOpen,
}: {
  task: ReviewTaskSummary;
  meta?: ReactNode;
  onOpen: (id: string) => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(task.id)}
        aria-label={`Open task "${task.title}"`}
        className={reviewTaskButtonClassName}
      >
        {task.title}
        {meta}
      </button>
    </li>
  );
}

function WeeklyReviewView({
  loading,
  review,
  todosLoading,
  todosById: _todosById,
  selectedId,
  selectedTodo,
  onRun,
  onOpenTask,
  onCloseDialog,
}: {
  loading: boolean;
  review: ReviewResult | null;
  todosLoading: boolean;
  todosById: Map<string, ReviewTodo>;
  selectedId: string | null;
  selectedTodo: ReviewTodo | undefined;
  onRun: () => void;
  onOpenTask: (id: string) => void;
  onCloseDialog: () => void;
}) {
  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Reflect"
        title="Weekly review"
        description="What got done, what slipped, and ideas for next week."
        actions={
          <Button
            type="button"
            onClick={onRun}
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
                    <ReviewTaskButton
                      key={task.id}
                      task={task}
                      onOpen={onOpenTask}
                      meta={
                        task.projectName ? (
                          <span className="text-brand-muted">
                            {" "}
                            · {task.projectName}
                          </span>
                        ) : null
                      }
                    />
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
                    <ReviewTaskButton
                      key={task.id}
                      task={task}
                      onOpen={onOpenTask}
                      meta={
                        <span className="font-mono text-[11px] text-brand-muted">
                          {" "}
                          · due {formatDueDateTime(task.dueDate)}
                        </span>
                      }
                    />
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

      <Dialog
        open={selectedId !== null && selectedTodo !== undefined}
        onOpenChange={(open) => {
          if (!open) onCloseDialog();
        }}
      >
        {selectedTodo ? (
          <AddTaskDialog data={selectedTodo as Doc<"todos">} />
        ) : null}
      </Dialog>
      {todosLoading ? null : null}
    </div>
  );
}

function WeeklyReviewConvex() {
  const { toast } = useToast();
  const generate = useAction(api.smart.weeklyReview.generate);
  const [loading, setLoading] = useState(false);
  const [review, setReview] = useState<ReviewResult | null>(null);
  const [selectedId, setSelectedId] = useState<Id<"todos"> | null>(null);

  const reviewIds = useMemo(() => {
    if (!review) return [] as Id<"todos">[];
    return [
      ...new Set([
        ...review.completed.map((task) => task.id),
        ...review.slipped.map((task) => task.id),
      ]),
    ] as Id<"todos">[];
  }, [review]);

  const todos = useQuery(
    api.queries.todos.getTodosByIds,
    reviewIds.length > 0 ? { ids: reviewIds } : "skip",
  );

  const todosById = useMemo(() => {
    const map = new Map<string, ReviewTodo>();
    (todos ?? []).forEach((todo) => {
      map.set(todo._id, todo);
    });
    return map;
  }, [todos]);

  const selectedTodo = selectedId ? todosById.get(selectedId) : undefined;

  const openTask = (id: string) => {
    if (todos === undefined) return;
    const todoId = id as Id<"todos">;
    if (!todosById.has(todoId)) {
      toast({
        title: "Couldn't open that task",
        description: "It may have been deleted since the review was generated.",
        duration: 4000,
      });
      return;
    }
    setSelectedId(todoId);
  };

  const run = async () => {
    setLoading(true);
    setSelectedId(null);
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
    <WeeklyReviewView
      loading={loading}
      review={review}
      todosLoading={reviewIds.length > 0 && todos === undefined}
      todosById={todosById}
      selectedId={selectedId}
      selectedTodo={selectedTodo}
      onRun={run}
      onOpenTask={openTask}
      onCloseDialog={() => setSelectedId(null)}
    />
  );
}

function WeeklyReviewNeon() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [review, setReview] = useState<ReviewResult | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const reviewIds = useMemo(() => {
    if (!review) return [] as string[];
    return [
      ...new Set([
        ...review.completed.map((task) => task.id),
        ...review.slipped.map((task) => task.id),
      ]),
    ];
  }, [review]);

  const todos = useNeonTodosByIds(reviewIds, reviewIds.length > 0);

  const todosById = useMemo(() => {
    const map = new Map<string, ReviewTodo>();
    (todos.data ?? []).forEach((todo) => {
      map.set(todo._id, todo);
    });
    return map;
  }, [todos.data]);

  const selectedTodo = selectedId ? todosById.get(selectedId) : undefined;

  const openTask = (id: string) => {
    if (todos.isLoading || todos.data === undefined) return;
    if (!todosById.has(id)) {
      toast({
        title: "Couldn't open that task",
        description: "It may have been deleted since the review was generated.",
        duration: 4000,
      });
      return;
    }
    setSelectedId(id);
  };

  const run = async () => {
    setLoading(true);
    setSelectedId(null);
    try {
      const result = (await neonApi.ai.weeklyReview({
        tzOffsetMinutes: new Date().getTimezoneOffset(),
      })) as ReviewResult;
      setReview(result);
    } catch (error) {
      toast({
        title:
          error instanceof Error
            ? error.message
            : "Couldn't generate the weekly review",
        duration: 4000,
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <WeeklyReviewView
      loading={loading}
      review={review}
      todosLoading={reviewIds.length > 0 && todos.data === undefined}
      todosById={todosById}
      selectedId={selectedId}
      selectedTodo={selectedTodo}
      onRun={run}
      onOpenTask={openTask}
      onCloseDialog={() => setSelectedId(null)}
    />
  );
}

export default function WeeklyReview() {
  if (isNeonDataBackend()) return <WeeklyReviewNeon />;
  return <WeeklyReviewConvex />;
}
