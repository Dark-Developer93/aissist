"use client";

import { useQuery } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

import Todos from "@/components/todos/Todos";
import { useWorkspace } from "@/components/providers/WorkspaceProvider";
import { isNeonDataBackend } from "@/lib/data/backend";
import { neonApi } from "@/lib/query/api-client";
import { queryKeys } from "@/lib/query/keys";

function AssignedTodosNeon() {
  const { orgId } = useWorkspace();
  const router = useRouter();
  const query = useQuery({
    queryKey: [...queryKeys.todos.all, "assigned-to-me", orgId] as const,
    queryFn: () => neonApi.todosAssignedToMe(),
    enabled: Boolean(orgId) && isNeonDataBackend(),
  });

  useEffect(() => {
    if (!orgId) {
      router.replace("/loggedin");
    }
  }, [orgId, router]);

  if (!orgId) {
    return (
      <p className="text-sm text-brand-muted">
        Switch to an organization workspace to see assigned tasks.
      </p>
    );
  }

  if (query.isLoading) {
    return <p className="text-sm text-brand-muted">Loading assigned tasks…</p>;
  }

  if (query.isError) {
    return (
      <p className="text-sm text-red-600 dark:text-red-400">
        Could not load assigned tasks.
      </p>
    );
  }

  const items = query.data ?? [];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-display text-2xl font-semibold text-brand-ink">
          Assigned to me
        </h1>
        <p className="mt-1 text-sm text-brand-muted">
          Open tasks in this organization assigned to you.
        </p>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-brand-muted">No tasks assigned to you.</p>
      ) : (
        <Todos items={items} />
      )}
    </div>
  );
}

export default function AssignedTodos() {
  if (!isNeonDataBackend()) {
    return (
      <p className="text-sm text-brand-muted">
        Task assignment is available on the Neon production backend.
      </p>
    );
  }
  return <AssignedTodosNeon />;
}
