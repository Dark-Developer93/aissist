/** Sort key for Today: planned tasks first (by planOrder), then dueDate. */
export function compareByPlanOrder(
  a: { planOrder?: number; dueDate: number },
  b: { planOrder?: number; dueDate: number },
): number {
  const aHas = typeof a.planOrder === "number";
  const bHas = typeof b.planOrder === "number";
  if (aHas && bHas) {
    return a.planOrder! - b.planOrder! || a.dueDate - b.dueDate;
  }
  if (aHas) return -1;
  if (bHas) return 1;
  return a.dueDate - b.dueDate;
}

export function sortByPlanOrder<T extends { planOrder?: number; dueDate: number }>(
  items: T[],
): T[] {
  return [...items].sort(compareByPlanOrder);
}
