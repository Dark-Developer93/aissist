import type {
  LabelDto,
  ProjectDto,
  SubTodoDto,
  TodoDto,
} from "@/lib/data/types";
import type {
  PreferencesPatch,
  UserDataExport,
  UserPreferences,
} from "@/lib/preferences";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as {
      error?: string;
    };
    throw new Error(body.error || `Request failed (${response.status})`);
  }
  if (response.status === 204) {
    return undefined as T;
  }
  return (await response.json()) as T;
}

export const neonApi = {
  todos: {
    list: () => request<TodoDto[]>("/api/data/todos"),
    completed: () => request<TodoDto[]>("/api/data/todos?filter=completed"),
    incomplete: () => request<TodoDto[]>("/api/data/todos?filter=incomplete"),
    total: () => request<{ total: number }>("/api/data/todos?filter=total"),
    today: (tzOffsetMinutes?: number) =>
      request<TodoDto[]>(
        `/api/data/todos?filter=today${tzOffsetMinutes !== undefined ? `&tzOffsetMinutes=${tzOffsetMinutes}` : ""}`,
      ),
    overdue: (tzOffsetMinutes?: number) =>
      request<TodoDto[]>(
        `/api/data/todos?filter=overdue${tzOffsetMinutes !== undefined ? `&tzOffsetMinutes=${tzOffsetMinutes}` : ""}`,
      ),
    byDate: (tzOffsetMinutes?: number) =>
      request<Record<string, TodoDto[]>>(
        `/api/data/todos?filter=by-date${tzOffsetMinutes !== undefined ? `&tzOffsetMinutes=${tzOffsetMinutes}` : ""}`,
      ),
    byProject: (projectId: string, status?: "completed" | "incomplete") =>
      request<TodoDto[]>(
        `/api/data/todos?projectId=${encodeURIComponent(projectId)}${status ? `&filter=${status}` : ""}`,
      ),
    byIds: (ids: string[]) =>
      request<TodoDto[]>("/api/data/todos", {
        method: "POST",
        body: JSON.stringify({ action: "byIds", ids }),
      }),
    create: (body: Record<string, unknown>) =>
      request<{ id: string }>("/api/data/todos", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    update: (taskId: string, body: Record<string, unknown>) =>
      request<{ id: string }>(`/api/data/todos/${taskId}`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    setCompleted: (taskId: string, isCompleted: boolean) =>
      request<{ id: string }>(`/api/data/todos/${taskId}`, {
        method: "PATCH",
        body: JSON.stringify({ isCompleted }),
      }),
    remove: (taskId: string) =>
      request<{ id: string }>(`/api/data/todos/${taskId}`, {
        method: "DELETE",
      }),
  },
  projects: {
    list: () => request<ProjectDto[]>("/api/data/projects"),
    get: (id: string) => request<ProjectDto | null>(`/api/data/projects/${id}`),
    default: () => request<ProjectDto | null>("/api/data/projects?default=1"),
    create: (name: string) =>
      request<{ id: string }>("/api/data/projects", {
        method: "POST",
        body: JSON.stringify({ name }),
      }),
    remove: (id: string, withTasks = false) =>
      request<{ id: string }>(
        `/api/data/projects/${id}${withTasks ? "?withTasks=1" : ""}`,
        { method: "DELETE" },
      ),
  },
  labels: {
    list: () => request<LabelDto[]>("/api/data/labels"),
    get: (id: string) => request<LabelDto | null>(`/api/data/labels/${id}`),
    default: () => request<LabelDto | null>("/api/data/labels?default=1"),
    create: (name: string) =>
      request<{ id: string }>("/api/data/labels", {
        method: "POST",
        body: JSON.stringify({ name }),
      }),
  },
  subTodos: {
    byParent: (parentId: string, filter?: "completed" | "incomplete") =>
      request<SubTodoDto[]>(
        `/api/data/sub-todos?parentId=${encodeURIComponent(parentId)}${filter ? `&filter=${filter}` : ""}`,
      ),
    create: (body: Record<string, unknown>) =>
      request<{ id: string }>("/api/data/sub-todos", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    setCompleted: (taskId: string, isCompleted: boolean) =>
      request<{ id: string }>(`/api/data/sub-todos/${taskId}`, {
        method: "PATCH",
        body: JSON.stringify({ isCompleted }),
      }),
    remove: (taskId: string) =>
      request<{ id: string }>(`/api/data/sub-todos/${taskId}`, {
        method: "DELETE",
      }),
  },
  preferences: {
    get: () => request<UserPreferences>("/api/data/preferences"),
    update: (patch: PreferencesPatch) =>
      request<UserPreferences>("/api/data/preferences", {
        method: "PATCH",
        body: JSON.stringify(patch),
      }),
    export: () => request<UserDataExport>("/api/data/preferences?export=1"),
  },
  search: {
    tasks: (query: string) =>
      request<TodoDto[]>("/api/data/search", {
        method: "POST",
        body: JSON.stringify({ query }),
      }),
  },
  ai: {
    planDay: (body: Record<string, unknown>) =>
      request<unknown>("/api/ai/plan-day", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    acceptPlan: (orderedIds: string[]) =>
      request<{ ok: true }>("/api/ai/plan-day", {
        method: "PATCH",
        body: JSON.stringify({ orderedIds }),
      }),
    quickAdd: (text: string, tzOffsetMinutes?: number) =>
      request<{
        title: string;
        dueDate: number | null;
        priority: number | null;
        projectId: string | null;
        projectName: string | null;
        labelId: string | null;
        labelName: string | null;
        projects?: { id: string; name: string }[];
        labels?: { id: string; name: string }[];
      }>("/api/ai/quick-add", {
        method: "POST",
        body: JSON.stringify({
          text,
          tzOffsetMinutes: tzOffsetMinutes ?? new Date().getTimezoneOffset(),
        }),
      }),
    duplicates: (body: Record<string, unknown>) =>
      request<unknown>("/api/ai/duplicates", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    suggestMeta: (body: Record<string, unknown>) =>
      request<unknown>("/api/ai/suggest-meta", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    weeklyReview: (body: Record<string, unknown>) =>
      request<unknown>("/api/ai/weekly-review", {
        method: "POST",
        body: JSON.stringify(body),
      }),
    suggestMissing: (body: Record<string, unknown>) =>
      request<unknown>("/api/ai/suggest-missing", {
        method: "POST",
        body: JSON.stringify(body),
      }),
  },
};
