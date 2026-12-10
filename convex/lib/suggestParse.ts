export type SuggestedItem = {
  taskName: string;
  description?: string;
  priority: number;
};

/** Parses the JSON fence Gemini returns for suggest-missing-tasks. */
export function parseSuggestedItems(content: string): SuggestedItem[] {
  const jsonMatch = content.match(/```json\n([\s\S]*?)\n```/);
  if (jsonMatch && jsonMatch[1]) {
    try {
      const todos = JSON.parse(jsonMatch[1])?.todos;
      if (!Array.isArray(todos)) {
        return [];
      }
      return todos
        .filter(
          (item): item is SuggestedItem =>
            item &&
            typeof item === "object" &&
            typeof item.taskName === "string" &&
            item.taskName.trim().length > 0,
        )
        .map((item) => ({
          taskName: String(item.taskName).trim(),
          description:
            typeof item.description === "string" ? item.description : undefined,
          priority:
            typeof item.priority === "number" && Number.isFinite(item.priority)
              ? Math.min(4, Math.max(1, Math.round(item.priority)))
              : 2,
        }))
        .slice(0, 5);
    } catch (error) {
      console.error("Failed to parse AI response:", error);
      return [];
    }
  }
  return [];
}
