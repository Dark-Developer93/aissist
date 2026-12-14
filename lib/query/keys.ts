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
  usage: {
    monthly: ["usage", "monthly"] as const,
  },
  orgs: {
    all: ["orgs"] as const,
    one: (id: string) => ["orgs", id] as const,
    members: (id: string) => ["orgs", id, "members"] as const,
    invites: (id: string) => ["orgs", id, "invites"] as const,
    audit: (id: string) => ["orgs", id, "audit"] as const,
  },
  search: (q: string) => ["search", q] as const,
  activity: {
    list: (userId?: string | null) =>
      ["ai-activity", "list", userId ?? "all"] as const,
    stats: (userId?: string | null) =>
      ["ai-activity", "stats", userId ?? "all"] as const,
    me: ["ai-activity", "me"] as const,
  },
  todosByLabel: {
    incomplete: (labelId: string) =>
      ["todos", "label", labelId, "incomplete"] as const,
    completed: (labelId: string) =>
      ["todos", "label", labelId, "completed"] as const,
  },
  openCountsByLabel: ["todos", "open-counts-by-label"] as const,
  highPriority: ["todos", "high-priority"] as const,
  noDueDate: ["todos", "no-due-date"] as const,
};
