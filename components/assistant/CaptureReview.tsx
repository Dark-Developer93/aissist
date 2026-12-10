"use client";

import { Loader2, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";

export interface DraftTask {
  key: string;
  include: boolean;
  title: string;
  /** YYYY-MM-DD */
  dueDate: string;
  priority: number;
  projectId: string;
  projectGuess: string | null;
}

export interface CaptureReviewProps {
  summary: string;
  tasks: DraftTask[];
  projects: { id: string; name: string }[];
  saving: boolean;
  onChange: (key: string, update: Partial<DraftTask>) => void;
  onRemove: (key: string) => void;
  onSubmit: () => void;
  onDiscard: () => void;
}

const fieldClass =
  "h-9 w-full rounded-md border border-brand-ink/15 bg-brand-paper px-2 text-sm text-brand-ink focus:border-brand-accent focus:outline-none focus:ring-2 focus:ring-brand-accent/30";

const CaptureReview = ({
  summary,
  tasks,
  projects,
  saving,
  onChange,
  onRemove,
  onSubmit,
  onDiscard,
}: CaptureReviewProps) => {
  const selected = tasks.filter((task) => task.include && task.title.trim());
  return (
    <div className="space-y-3">
      {summary && <p className="text-sm text-brand-muted">{summary}</p>}
      {tasks.length === 0 ? (
        <p className="rounded-lg border border-dashed border-brand-ink/15 p-4 text-sm text-brand-muted">
          No action items found. Try a clearer photo or say the tasks out loud.
        </p>
      ) : (
        <ul className="space-y-2" aria-label="Tasks found">
          {tasks.map((task, index) => {
            const base = `capture-${task.key}`;
            return (
              <li
                key={task.key}
                className="rounded-xl border border-brand-ink/10 bg-brand-paper p-3 shadow-sm"
              >
                <div className="flex items-center gap-2">
                  <input
                    id={`${base}-include`}
                    type="checkbox"
                    checked={task.include}
                    onChange={(event) =>
                      onChange(task.key, { include: event.target.checked })
                    }
                    className="h-4 w-4 accent-brand-accent"
                    aria-label={`Include task ${index + 1}`}
                  />
                  <label htmlFor={`${base}-title`} className="sr-only">
                    Title of task {index + 1}
                  </label>
                  <input
                    id={`${base}-title`}
                    value={task.title}
                    maxLength={200}
                    onChange={(event) =>
                      onChange(task.key, { title: event.target.value })
                    }
                    className={fieldClass}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 shrink-0 text-brand-muted"
                    onClick={() => onRemove(task.key)}
                    aria-label={`Remove task ${index + 1}`}
                  >
                    <Trash2 aria-hidden className="h-4 w-4" />
                  </Button>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  <label htmlFor={`${base}-due`} className="block">
                    <span className="mb-0.5 block text-[11px] text-brand-muted">
                      Due
                    </span>
                    <input
                      id={`${base}-due`}
                      type="date"
                      value={task.dueDate}
                      required
                      onChange={(event) =>
                        onChange(task.key, { dueDate: event.target.value })
                      }
                      className={fieldClass}
                    />
                  </label>
                  <label htmlFor={`${base}-priority`} className="block">
                    <span className="mb-0.5 block text-[11px] text-brand-muted">
                      Priority
                    </span>
                    <select
                      id={`${base}-priority`}
                      value={task.priority}
                      onChange={(event) =>
                        onChange(task.key, {
                          priority: Number(event.target.value),
                        })
                      }
                      className={fieldClass}
                    >
                      <option value={1}>Low</option>
                      <option value={2}>Medium</option>
                      <option value={3}>High</option>
                      <option value={4}>Highest</option>
                    </select>
                  </label>
                  <label
                    htmlFor={`${base}-project`}
                    className="block col-span-2 sm:col-span-1"
                  >
                    <span className="mb-0.5 block text-[11px] text-brand-muted">
                      Project
                    </span>
                    <select
                      id={`${base}-project`}
                      value={task.projectId}
                      onChange={(event) =>
                        onChange(task.key, { projectId: event.target.value })
                      }
                      className={fieldClass}
                    >
                      <option value="">Get Started (default)</option>
                      {projects.map((project) => (
                        <option key={project.id} value={project.id}>
                          {project.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {task.projectGuess && !task.projectId && (
                  <p className="mt-1.5 text-[11px] text-brand-muted">
                    Gemini suggested “{task.projectGuess}”, which isn&apos;t one
                    of your projects.
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="ghost"
          onClick={onDiscard}
          disabled={saving}
        >
          Discard
        </Button>
        <Button
          type="button"
          onClick={onSubmit}
          disabled={saving || selected.length === 0}
          className="bg-brand-ink text-brand-cream hover:bg-brand-ink/90"
        >
          {saving && (
            <Loader2 aria-hidden className="mr-2 h-4 w-4 animate-spin" />
          )}
          Create {selected.length} task{selected.length === 1 ? "" : "s"}
        </Button>
      </div>
    </div>
  );
};

export default CaptureReview;
