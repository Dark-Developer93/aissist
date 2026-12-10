/** High / Highest in the app's 1–4 priority scale. */
export function isHighPriority(priority: number): boolean {
  return priority >= 3;
}

/**
 * Schema requires `dueDate`, so undated tasks are not representable yet.
 * Kept as a named predicate so the Filters UI and tests stay aligned if
 * due dates become optional later.
 */
export function hasNoDueDate(dueDate: number | null | undefined): boolean {
  return dueDate == null || !Number.isFinite(dueDate);
}
