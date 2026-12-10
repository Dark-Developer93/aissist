// Vote label / project / priority from similar existing tasks.

export interface SimilarTaskMeta {
  id: string;
  score: number;
  projectId: string;
  labelId: string;
  priority: number;
  isCompleted: boolean;
}

export interface MetaSuggestion {
  projectId: string | null;
  labelId: string | null;
  priority: number | null;
  /** How many similar tasks contributed (after filtering). */
  support: number;
  /** Best similarity score among contributors. */
  topScore: number;
}

const DEFAULT_MIN_SCORE = 0.62;
const DEFAULT_LIMIT = 8;

function mode<T extends string | number>(
  values: T[],
): { value: T; count: number } | null {
  if (values.length === 0) return null;
  const counts = new Map<T, number>();
  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  let best: { value: T; count: number } | null = null;
  for (const [value, count] of counts) {
    if (!best || count > best.count) {
      best = { value, count };
    }
  }
  return best;
}

/**
 * Weighted-ish majority vote: higher-scoring neighbors count once each but
 * we prefer modes among the top hits. Completed tasks are included — past
 * labeling habits are useful even after a task is done.
 */
export function suggestMetaFromSimilar(
  hits: SimilarTaskMeta[],
  options?: { minScore?: number; limit?: number },
): MetaSuggestion {
  const minScore = options?.minScore ?? DEFAULT_MIN_SCORE;
  const limit = options?.limit ?? DEFAULT_LIMIT;
  const usable = hits
    .filter((hit) => hit.score >= minScore)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  if (usable.length === 0) {
    return {
      projectId: null,
      labelId: null,
      priority: null,
      support: 0,
      topScore: 0,
    };
  }

  const project = mode(usable.map((h) => h.projectId));
  const label = mode(usable.map((h) => h.labelId));
  const priority = mode(usable.map((h) => h.priority));

  return {
    projectId: project?.value ?? null,
    labelId: label?.value ?? null,
    priority: priority?.value ?? null,
    support: usable.length,
    topScore: usable[0].score,
  };
}
