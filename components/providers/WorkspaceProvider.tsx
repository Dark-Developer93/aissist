"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";

import { isNeonDataBackend } from "@/lib/data/backend";
import { setActiveWorkspaceOrgId } from "@/lib/orgs/workspace-header";
import type { OrgDto } from "@/lib/orgs/orgs";
import { neonApi } from "@/lib/query/api-client";
import { queryKeys } from "@/lib/query/keys";

const STORAGE_KEY = "aissist.workspaceOrgId";

type WorkspaceContextValue = {
  orgId: string | null;
  org: OrgDto | null;
  orgs: OrgDto[];
  isLoading: boolean;
  setOrgId: (orgId: string | null) => void;
  refresh: () => void;
};

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

const CONVEX_WORKSPACE: WorkspaceContextValue = {
  orgId: null,
  org: null,
  orgs: [],
  isLoading: false,
  setOrgId: () => undefined,
  refresh: () => undefined,
};

function readStoredOrgId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const neon = isNeonDataBackend();
  const queryClient = useQueryClient();
  const [orgId, setOrgIdState] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setOrgIdState(readStoredOrgId());
    setHydrated(true);
  }, []);

  const orgsQuery = useQuery({
    queryKey: queryKeys.orgs.all,
    queryFn: async () => (await neonApi.orgs.list()).orgs,
    enabled: neon && hydrated,
  });

  const orgs = useMemo(() => orgsQuery.data ?? [], [orgsQuery.data]);
  const org = orgId ? orgs.find((item) => item.id === orgId) ?? null : null;

  useEffect(() => {
    if (!hydrated || !orgsQuery.isSuccess) return;
    if (orgId && !orgs.some((item) => item.id === orgId)) {
      setOrgIdState(null);
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        /* ignore */
      }
    }
  }, [hydrated, orgId, orgs, orgsQuery.isSuccess]);

  useEffect(() => {
    setActiveWorkspaceOrgId(orgId);
  }, [orgId]);

  const setOrgId = useCallback(
    (next: string | null) => {
      setOrgIdState(next);
      try {
        if (next) window.localStorage.setItem(STORAGE_KEY, next);
        else window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        /* ignore */
      }
      setActiveWorkspaceOrgId(next);
      queryClient.invalidateQueries().catch(() => undefined);
    },
    [queryClient],
  );

  const refresh = useCallback(() => {
    orgsQuery.refetch().catch(() => undefined);
  }, [orgsQuery]);

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      orgId,
      org,
      orgs,
      isLoading: neon && (!hydrated || orgsQuery.isLoading),
      setOrgId,
      refresh,
    }),
    [orgId, org, orgs, neon, hydrated, orgsQuery.isLoading, setOrgId, refresh],
  );

  if (!neon) {
    return (
      <WorkspaceContext.Provider value={CONVEX_WORKSPACE}>
        {children}
      </WorkspaceContext.Provider>
    );
  }

  return (
    <WorkspaceContext.Provider value={value}>
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error("useWorkspace must be used within WorkspaceProvider");
  }
  return ctx;
}
