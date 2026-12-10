export {
  combineLocalDateAndTime,
  formatDate,
  formatDueDateTime,
  hasLocalTime,
  toTimeInputValue,
} from "./date";
export { primaryItems } from "./navigationItems";
export const priorityMap = {
  highest: 4,
  high: 3,
  medium: 2,
  low: 1,
};

export const getPriorityLabel = (priority: number | undefined) => {
  const label =
    Object.keys(priorityMap).find(
      (key) => priorityMap[key as keyof typeof priorityMap] === priority,
    ) || "Medium";
  return label.charAt(0).toUpperCase() + label.slice(1);
};
