// Per-user guard in front of the shared free-tier Gemini key. Google's
// free tier allows only a few requests per minute per project, so one busy
// user shouldn't be able to drain it for everyone. Counted from the
// aiCalls log, so it needs no extra table.
export const AI_GENERATIONS_PER_MINUTE = 12;
export const RATE_WINDOW_MS = 60_000;

/** Seconds until the oldest call in the window ages out (at least 1). */
export function retryAfterSeconds(oldestInWindow: number, now: number): number {
  return Math.max(1, Math.ceil((oldestInWindow + RATE_WINDOW_MS - now) / 1000));
}

export function isOverLimit(countInWindow: number): boolean {
  return countInWindow >= AI_GENERATIONS_PER_MINUTE;
}
