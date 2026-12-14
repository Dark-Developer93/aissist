"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { isNeonDataBackend } from "@/lib/data/backend";
import type { TodoDto } from "@/lib/data/types";
import type { PreferencesPatch } from "@/lib/preferences";
import { neonApi } from "@/lib/query/api-client";
import { queryKeys } from "@/lib/query/keys";

export function useNeonEnabled() {
  return isNeonDataBackend();
}

export function useNeonTodos(enabled = true) {
  return useQuery({
    queryKey: queryKeys.todos.all,
    queryFn: () => neonApi.todos.list(),
    enabled: enabled && isNeonDataBackend(),
  });
}

export function useNeonCompletedTodos(enabled = true) {
  return useQuery({
    queryKey: queryKeys.todos.completed,
    queryFn: () => neonApi.todos.completed(),
    enabled: enabled && isNeonDataBackend(),
  });
}

export function useNeonIncompleteTodos(enabled = true) {
  return useQuery({
    queryKey: queryKeys.todos.incomplete,
    queryFn: () => neonApi.todos.incomplete(),
    enabled: enabled && isNeonDataBackend(),
  });
}

export function useNeonTotalTodos(enabled = true) {
  return useQuery({
    queryKey: queryKeys.todos.total,
    queryFn: async () => (await neonApi.todos.total()).total,
    enabled: enabled && isNeonDataBackend(),
  });
}

export function useNeonTodayTodos(tzOffsetMinutes?: number, enabled = true) {
  return useQuery({
    queryKey: queryKeys.todos.today(tzOffsetMinutes),
    queryFn: () => neonApi.todos.today(tzOffsetMinutes),
    enabled: enabled && isNeonDataBackend(),
  });
}

export function useNeonOverdueTodos(tzOffsetMinutes?: number, enabled = true) {
  return useQuery({
    queryKey: queryKeys.todos.overdue(tzOffsetMinutes),
    queryFn: () => neonApi.todos.overdue(tzOffsetMinutes),
    enabled: enabled && isNeonDataBackend(),
  });
}

export function useNeonTodosByDate(tzOffsetMinutes?: number, enabled = true) {
  return useQuery({
    queryKey: queryKeys.todos.byDate(tzOffsetMinutes),
    queryFn: () => neonApi.todos.byDate(tzOffsetMinutes),
    enabled: enabled && isNeonDataBackend(),
  });
}

export function useNeonTodosByProject(
  projectId: string | undefined,
  status?: "completed" | "incomplete",
  enabled = true,
) {
  return useQuery({
    queryKey: [
      ...queryKeys.todos.byProject(projectId ?? ""),
      status ?? "all",
    ] as const,
    queryFn: () => neonApi.todos.byProject(projectId!, status),
    enabled: Boolean(projectId) && enabled && isNeonDataBackend(),
  });
}

export function useNeonTodosByLabel(
  labelId: string | undefined,
  status: "completed" | "incomplete" = "incomplete",
  enabled = true,
) {
  return useQuery({
    queryKey:
      status === "completed"
        ? queryKeys.todosByLabel.completed(labelId ?? "")
        : queryKeys.todosByLabel.incomplete(labelId ?? ""),
    queryFn: () => neonApi.todos.byLabel(labelId!, status),
    enabled: Boolean(labelId) && enabled && isNeonDataBackend(),
  });
}

export function useNeonOpenCountsByLabel(enabled = true) {
  return useQuery({
    queryKey: queryKeys.openCountsByLabel,
    queryFn: () => neonApi.todos.openCountsByLabel(),
    enabled: enabled && isNeonDataBackend(),
  });
}

export function useNeonHighPriorityTodos(enabled = true) {
  return useQuery({
    queryKey: queryKeys.highPriority,
    queryFn: () => neonApi.todos.highPriority(),
    enabled: enabled && isNeonDataBackend(),
  });
}

export function useNeonNoDueDateTodos(enabled = true) {
  return useQuery({
    queryKey: queryKeys.noDueDate,
    queryFn: () => neonApi.todos.noDueDate(),
    enabled: enabled && isNeonDataBackend(),
  });
}

export function useNeonTodosByIds(ids: string[], enabled = true) {
  return useQuery({
    queryKey: queryKeys.todos.byIds(ids),
    queryFn: () => neonApi.todos.byIds(ids),
    enabled: ids.length > 0 && enabled && isNeonDataBackend(),
  });
}

export function useNeonAdminMe(enabled = true) {
  return useQuery({
    queryKey: queryKeys.activity.me,
    queryFn: () => neonApi.admin.me(),
    enabled: enabled && isNeonDataBackend(),
  });
}

export function useNeonActivityList(userId: string | null, enabled = true) {
  return useQuery({
    queryKey: queryKeys.activity.list(userId),
    queryFn: () =>
      neonApi.admin.activity({
        limit: 100,
        userId: userId ?? undefined,
      }),
    enabled: enabled && isNeonDataBackend(),
  });
}

export function useNeonActivityStats(userId: string | null, enabled = true) {
  return useQuery({
    queryKey: queryKeys.activity.stats(userId),
    queryFn: () =>
      neonApi.admin.activity({
        userId: userId ?? undefined,
        stats: true,
      }),
    enabled: enabled && isNeonDataBackend(),
  });
}

export function useNeonProjects(enabled = true) {
  return useQuery({
    queryKey: queryKeys.projects.all,
    queryFn: () => neonApi.projects.list(),
    enabled: enabled && isNeonDataBackend(),
  });
}

export function useNeonProject(projectId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: queryKeys.projects.one(projectId ?? ""),
    queryFn: () => neonApi.projects.get(projectId!),
    enabled: Boolean(projectId) && enabled && isNeonDataBackend(),
  });
}

export function useNeonDefaultProject(enabled = true) {
  return useQuery({
    queryKey: queryKeys.projects.default,
    queryFn: () => neonApi.projects.default(),
    enabled: enabled && isNeonDataBackend(),
  });
}

export function useNeonLabels(enabled = true) {
  return useQuery({
    queryKey: queryKeys.labels.all,
    queryFn: () => neonApi.labels.list(),
    enabled: enabled && isNeonDataBackend(),
  });
}

export function useNeonLabel(labelId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: queryKeys.labels.one(labelId ?? ""),
    queryFn: () => neonApi.labels.get(labelId!),
    enabled: Boolean(labelId) && enabled && isNeonDataBackend(),
  });
}

export function useNeonDefaultLabel(enabled = true) {
  return useQuery({
    queryKey: queryKeys.labels.default,
    queryFn: () => neonApi.labels.default(),
    enabled: enabled && isNeonDataBackend(),
  });
}

export function useNeonSubTodos(
  parentId: string | undefined,
  filter?: "completed" | "incomplete",
  enabled = true,
) {
  const parent = parentId ?? "";
  let queryKey: readonly string[] = queryKeys.subTodos.byParent(parent);
  if (filter === "completed") {
    queryKey = queryKeys.subTodos.completed(parent);
  } else if (filter === "incomplete") {
    queryKey = queryKeys.subTodos.incomplete(parent);
  }
  return useQuery({
    queryKey,
    queryFn: () => neonApi.subTodos.byParent(parentId!, filter),
    enabled: Boolean(parentId) && enabled && isNeonDataBackend(),
  });
}

export function useNeonPreferences(enabled = true) {
  return useQuery({
    queryKey: queryKeys.preferences.get,
    queryFn: () => neonApi.preferences.get(),
    enabled: enabled && isNeonDataBackend(),
  });
}

export function useNeonExport(enabled = false) {
  return useQuery({
    queryKey: queryKeys.preferences.export,
    queryFn: () => neonApi.preferences.export(),
    enabled: enabled && isNeonDataBackend(),
  });
}

export function useNeonMonthlyUsage(enabled = true) {
  return useQuery({
    queryKey: queryKeys.usage.monthly,
    queryFn: () => neonApi.usage.monthly(),
    enabled: enabled && isNeonDataBackend(),
    refetchInterval: 60_000,
  });
}

function invalidateTodoLists(qc: ReturnType<typeof useQueryClient>) {
  return Promise.all([
    qc.invalidateQueries({ queryKey: ["todos"] }),
    qc.invalidateQueries({ queryKey: ["subTodos"] }),
  ]);
}

export function useToggleTodoMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      taskId,
      isCompleted,
    }: {
      taskId: string;
      isCompleted: boolean;
    }) => neonApi.todos.setCompleted(taskId, isCompleted),
    onMutate: async ({ taskId, isCompleted }) => {
      await qc.cancelQueries({ queryKey: ["todos"] });
      const previous = qc.getQueriesData<TodoDto[]>({ queryKey: ["todos"] });
      qc.setQueriesData<TodoDto[]>({ queryKey: ["todos"] }, (old) =>
        old?.map((t) => (t._id === taskId ? { ...t, isCompleted } : t)),
      );
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      ctx?.previous.forEach(([key, data]) => {
        qc.setQueryData(key, data);
      });
    },
    onSettled: () => {
      invalidateTodoLists(qc).catch(() => undefined);
    },
  });
}

export function useCreateTodoMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => neonApi.todos.create(body),
    onSettled: () => {
      invalidateTodoLists(qc).catch(() => undefined);
    },
  });
}

export function useUpdateTodoMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      taskId,
      ...body
    }: {
      taskId: string;
      taskName: string;
      description?: string;
      priority: number;
      dueDate: number;
      projectId: string;
      labelId: string;
      assigneeId?: string | null;
    }) => neonApi.todos.update(taskId, body),
    onSettled: () => {
      invalidateTodoLists(qc).catch(() => undefined);
    },
  });
}

export function useDeleteTodoMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (taskId: string) => neonApi.todos.remove(taskId),
    onMutate: async (taskId) => {
      await qc.cancelQueries({ queryKey: ["todos"] });
      const previous = qc.getQueriesData<TodoDto[]>({ queryKey: ["todos"] });
      qc.setQueriesData<TodoDto[]>({ queryKey: ["todos"] }, (old) =>
        old?.filter((t) => t._id !== taskId),
      );
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      ctx?.previous.forEach(([key, data]) => {
        qc.setQueryData(key, data);
      });
    },
    onSettled: () => {
      invalidateTodoLists(qc).catch(() => undefined);
    },
  });
}

export function useCreateSubTodoMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) =>
      neonApi.subTodos.create(body),
    onSettled: () => {
      invalidateTodoLists(qc).catch(() => undefined);
    },
  });
}

export function useToggleSubTodoMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      taskId,
      isCompleted,
    }: {
      taskId: string;
      isCompleted: boolean;
    }) => neonApi.subTodos.setCompleted(taskId, isCompleted),
    onSettled: () => {
      invalidateTodoLists(qc).catch(() => undefined);
    },
  });
}

export function useDeleteSubTodoMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (taskId: string) => neonApi.subTodos.remove(taskId),
    onSettled: () => {
      invalidateTodoLists(qc).catch(() => undefined);
    },
  });
}

export function useCreateProjectMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => neonApi.projects.create(name),
    onSettled: () =>
      qc.invalidateQueries({ queryKey: ["projects"] }).catch(() => undefined),
  });
}

export function useDeleteProjectMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, withTasks }: { id: string; withTasks?: boolean }) =>
      neonApi.projects.remove(id, withTasks),
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["projects"] }),
        invalidateTodoLists(qc),
      ]).catch(() => undefined),
  });
}

export function useCreateLabelMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (name: string) => neonApi.labels.create(name),
    onSettled: () =>
      qc.invalidateQueries({ queryKey: ["labels"] }).catch(() => undefined),
  });
}

export function useRenameLabelMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      neonApi.labels.rename(id, name),
    onSettled: () =>
      qc.invalidateQueries({ queryKey: ["labels"] }).catch(() => undefined),
  });
}

export function useDeleteLabelMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => neonApi.labels.remove(id),
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["labels"] }),
        invalidateTodoLists(qc),
      ]).catch(() => undefined),
  });
}

export function useUpdatePreferencesMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (patch: PreferencesPatch) => neonApi.preferences.update(patch),
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: queryKeys.preferences.get });
      const previous = qc.getQueryData(queryKeys.preferences.get);
      qc.setQueryData(queryKeys.preferences.get, (old: unknown) =>
        old && typeof old === "object" ? { ...old, ...patch } : old,
      );
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.previous !== undefined) {
        qc.setQueryData(queryKeys.preferences.get, ctx.previous);
      }
    },
    onSettled: () =>
      qc
        .invalidateQueries({ queryKey: queryKeys.preferences.get })
        .catch(() => undefined),
  });
}

export function useSearchTasksMutation() {
  return useMutation({
    mutationFn: (query: string) => neonApi.search.tasks(query),
  });
}
