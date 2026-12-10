export const queryKeys = {
  todos: {
    all: ["todos"] as const,
    completed: ["todos", "completed"] as const,
    incomplete: ["todos", "incomplete"] as const,
    total: ["todos", "total"] as const,
    today: (tz?: number) => ["todos", "today", tz] as const,
    overdue: (tz?: number) => ["todos", "overdue", tz] as const,
    byDate: (tz?: number) => ["todos", "by-date", tz] as const,
    byProject: (projectId: string) => ["todos", "project", projectId] as const,
    byIds: (ids: string[]) => ["todos", "ids", ...ids] as const,
  },
  projects: {
    all: ["projects"] as const,
    one: (id: string) => ["projects", id] as const,
    default: ["projects", "default"] as const,
  },
  labels: {
    all: ["labels"] as const,
    one: (id: string) => ["labels", id] as const,
    default: ["labels", "default"] as const,
  },
  subTodos: {
    byParent: (parentId: string) => ["subTodos", parentId] as const,
    incomplete: (parentId: string) =>
      ["subTodos", parentId, "incomplete"] as const,
    completed: (parentId: string) =>
      ["subTodos", parentId, "completed"] as const,
  },
  preferences: {
    get: ["preferences"] as const,
    export: ["preferences", "export"] as const,
  },
  search: (q: string) => ["search", q] as const,
  activity: ["ai-activity"] as const,
};
