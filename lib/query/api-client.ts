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
import type { OrgDto, OrgInviteDto, OrgMemberDto } from "@/lib/orgs/orgs";
import { getActiveWorkspaceOrgId } from "@/lib/orgs/workspace-header";

/**
 * Thrown by `request()` for a non-ok response. Carries the structured
 * fields the Phase 4 quota/rate-limit JSON bodies add (see
 * `lib/data/http.ts`'s `aiErrorResponse`) when present, so UI can show the
 * reset date or a countdown instead of just the message text.
 */
export class ApiRequestError extends Error {
  readonly code?: string;

  readonly resetsAt?: string;

  readonly creditsUsed?: number;

  readonly creditsLimit?: number;

  readonly retryAfterSeconds?: number;

  constructor(
    message: string,
    extra: {
      code?: string;
      resetsAt?: string;
      creditsUsed?: number;
      creditsLimit?: number;
      retryAfterSeconds?: number;
    } = {},
  ) {
    super(message);
    this.name = "ApiRequestError";
    Object.assign(this, extra);
  }
}

/**
 * `error` is either a plain string (most Neon routes) or the nested
 * `{ code, message, ... }` shape AI quota/rate-limit errors use — read
 * whichever is present.
 */
function parseApiError(body: unknown, status: number): ApiRequestError {
  const error = (body as { error?: unknown } | null)?.error;
  if (error && typeof error === "object") {
    const nested = error as {
      code?: string;
      message?: string;
      resetsAt?: string;
      creditsUsed?: number;
      creditsLimit?: number;
      retryAfterSeconds?: number;
    };
    return new ApiRequestError(
      nested.message || `Request failed (${status})`,
      nested,
    );
  }
  if (typeof error === "string" && error) {
    return new ApiRequestError(error);
  }
  return new ApiRequestError(`Request failed (${status})`);
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const orgId = getActiveWorkspaceOrgId();
  const response = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(orgId ? { "X-Workspace-Org-Id": orgId } : {}),
      ...(init?.headers ?? {}),
    },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw parseApiError(body, response.status);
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
    byLabel: (labelId: string, status?: "completed" | "incomplete") =>
      request<TodoDto[]>(
        `/api/data/todos?labelId=${encodeURIComponent(labelId)}${status ? `&filter=${status}` : ""}`,
      ),
    highPriority: () =>
      request<TodoDto[]>("/api/data/todos?filter=high-priority"),
    noDueDate: () => request<TodoDto[]>("/api/data/todos?filter=no-due-date"),
    openCountsByLabel: () =>
      request<Record<string, number>>(
        "/api/data/todos?filter=open-counts-by-label",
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
    rename: (id: string, name: string) =>
      request<{ id: string }>(`/api/data/labels/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ name }),
      }),
    remove: (id: string) =>
      request<{ id: string }>(`/api/data/labels/${id}`, {
        method: "DELETE",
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
  usage: {
    monthly: () =>
      request<{
        plan: string;
        month: string;
        creditsUsed: number;
        creditsLimit: number;
        remaining: number;
        resetsAt: string;
        resetsLabel: string;
        freeTier?: {
          enabled: boolean;
          model: string;
          usedToday: number;
          dailyCap: number;
          remainingToday: number;
          resetsAt: string;
          resetsLabel: string;
          pacificDay: string;
        };
        orgId?: string | null;
        memberCreditsUsed?: number | null;
        memberCreditsLimit?: number | null;
      }>("/api/data/usage"),
  },
  orgs: {
    list: () => request<{ orgs: OrgDto[] }>("/api/orgs"),
    create: (name: string) =>
      request<{ org: OrgDto }>("/api/orgs", {
        method: "POST",
        body: JSON.stringify({ name }),
      }),
    get: (orgId: string) => request<{ org: OrgDto }>(`/api/orgs/${orgId}`),
    leave: (orgId: string) =>
      request<{ ok: true }>(`/api/orgs/${orgId}?leave=1`, {
        method: "DELETE",
      }),
    remove: (orgId: string) =>
      request<{ ok: true }>(`/api/orgs/${orgId}`, { method: "DELETE" }),
    members: (orgId: string) =>
      request<{
        members: Array<OrgMemberDto & { creditsUsedThisMonth: number }>;
      }>(`/api/orgs/${orgId}/members`),
    updateMember: (
      orgId: string,
      body: {
        userId: string;
        role?: string;
        aiCap?: number | null;
        remove?: boolean;
      },
    ) =>
      request<{ ok: true }>(`/api/orgs/${orgId}/members`, {
        method: "PATCH",
        body: JSON.stringify(body),
      }),
    invites: (orgId: string) =>
      request<{ invites: OrgInviteDto[] }>(`/api/orgs/${orgId}/invites`),
    createInvite: (orgId: string, email: string, role = "member") =>
      request<{ inviteId: string; expiresAt: string }>(
        `/api/orgs/${orgId}/invites`,
        {
          method: "POST",
          body: JSON.stringify({ email, role }),
        },
      ),
    revokeInvite: (orgId: string, inviteId: string) =>
      request<{ ok: true }>(
        `/api/orgs/${orgId}/invites?inviteId=${encodeURIComponent(inviteId)}`,
        { method: "DELETE" },
      ),
    audit: (orgId: string) =>
      request<{
        entries: Array<{
          id: string;
          action: string;
          actorEmail: string;
          target: string | null;
          metadata: Record<string, unknown> | null;
          createdAt: string;
        }>;
      }>(`/api/orgs/${orgId}/audit`),
    previewInvite: (token: string) =>
      request<{
        orgName: string;
        orgSlug: string;
        email: string;
        role: string;
        expiresAt: string;
        accepted: boolean;
        expired: boolean;
      }>(`/api/orgs/invites/${encodeURIComponent(token)}`),
    acceptInvite: (token: string) =>
      request<{ orgId: string; orgName: string }>(
        `/api/orgs/invites/${encodeURIComponent(token)}`,
        { method: "POST" },
      ),
  },
  search: {
    tasks: (query: string) =>
      request<TodoDto[]>("/api/data/search", {
        method: "POST",
        body: JSON.stringify({ query }),
      }),
  },
  todosAssignedToMe: () =>
    request<TodoDto[]>("/api/data/todos?filter=assigned-to-me"),
  setTodoAssignee: (taskId: string, assigneeId: string | null) =>
    request<{ id: string }>(`/api/data/todos/${taskId}`, {
      method: "PATCH",
      body: JSON.stringify({ assigneeId }),
    }),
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
    applyProposal: (proposal: unknown) =>
      request<{ ok: true; message: string } | { ok: false; error: string }>(
        "/api/ai/assistant/apply",
        {
          method: "POST",
          body: JSON.stringify({ proposal }),
        },
      ),
    createCapturedTasks: (
      tasks: Array<{
        title: string;
        description?: string;
        dueDate: number;
        priority: number;
        projectId?: string;
      }>,
    ) =>
      request<{ ok: true; created: number } | { ok: false; error: string }>(
        "/api/ai/assistant/capture-tasks",
        {
          method: "POST",
          body: JSON.stringify({ tasks }),
        },
      ),
  },
  admin: {
    me: () => request<{ isAdmin: boolean }>("/api/data/admin/me"),
    activity: (opts?: { limit?: number; userId?: string; stats?: boolean }) => {
      const params = new URLSearchParams();
      if (opts?.limit !== undefined) params.set("limit", String(opts.limit));
      if (opts?.userId) params.set("userId", opts.userId);
      if (opts?.stats) params.set("stats", "1");
      const qs = params.toString();
      return request<unknown>(`/api/data/admin/activity${qs ? `?${qs}` : ""}`);
    },
  },
};
