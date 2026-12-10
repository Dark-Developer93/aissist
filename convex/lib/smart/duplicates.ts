// Similarity helpers for duplicate-task warnings.
// gemini-embedding-001 scores unrelated short titles ~0.4–0.55 and real
// matches above ~0.6 (see assistant/retrieval). Near-duplicates of short
// task titles land higher still, so we warn from DUPLICATE_SCORE upward.

export const DUPLICATE_SCORE = 0.82;
export const DUPLICATE_SOFT_SCORE = 0.72;
export const DUPLICATE_RESULT_LIMIT = 5;

export interface SimilarityHit {
  id: string;
  title: string;
  score: number;
  isCompleted: boolean;
}

export type DuplicateSeverity = "none" | "similar" | "likely";

export function duplicateSeverity(score: number): DuplicateSeverity {
  if (score >= DUPLICATE_SCORE) return "likely";
  if (score >= DUPLICATE_SOFT_SCORE) return "similar";
  return "none";
}

/** Keep open tasks, ranked by score, capped. */
export function filterDuplicateHits(
  hits: SimilarityHit[],
  options?: { includeCompleted?: boolean; limit?: number },
): SimilarityHit[] {
  const includeCompleted = options?.includeCompleted ?? false;
  const limit = options?.limit ?? DUPLICATE_RESULT_LIMIT;
  return hits
    .filter((hit) => includeCompleted || !hit.isCompleted)
    .filter((hit) => duplicateSeverity(hit.score) !== "none")
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(1, limit));
}

export function strongestDuplicate(
  hits: SimilarityHit[],
): SimilarityHit | null {
  const filtered = filterDuplicateHits(hits);
  return filtered[0] ?? null;
}
