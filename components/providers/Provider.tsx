"use client";

import { ReactNode, useMemo } from "react";
import { SessionProvider } from "next-auth/react";
import { Session } from "next-auth";
import { ConvexProviderWithAuth, ConvexReactClient } from "convex/react";

import { AddTaskProvider } from "@/components/add-tasks/AddTaskProvider";
import AddTaskFab from "@/components/add-tasks/AddTaskFab";
import { PreferencesProvider } from "@/components/providers/PreferencesProvider";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { WorkspaceProvider } from "@/components/providers/WorkspaceProvider";
import { isNeonDataBackend } from "@/lib/data/backend";
import { useConvexAuth } from "../../hooks/useConvexAuth";

function ConvexTree({
  children,
  session,
}: {
  children: ReactNode;
  session: Session | null;
}) {
  const client = useMemo(() => {
    const url = process.env.NEXT_PUBLIC_CONVEX_URL;
    if (!url) {
      throw new Error("Missing NEXT_PUBLIC_CONVEX_URL");
    }
    return new ConvexReactClient(url);
  }, []);

  return (
    <SessionProvider session={session}>
      <QueryProvider>
        <WorkspaceProvider>
          <ConvexProviderWithAuth client={client} useAuth={useConvexAuth}>
            <PreferencesProvider>
              <AddTaskProvider>
                {children}
                <AddTaskFab />
              </AddTaskProvider>
            </PreferencesProvider>
          </ConvexProviderWithAuth>
        </WorkspaceProvider>
      </QueryProvider>
    </SessionProvider>
  );
}

function NeonTree({ children }: { children: ReactNode }) {
  return (
    <QueryProvider>
      <WorkspaceProvider>
        <PreferencesProvider>
          <AddTaskProvider>
            {children}
            <AddTaskFab />
          </AddTaskProvider>
        </PreferencesProvider>
      </WorkspaceProvider>
    </QueryProvider>
  );
}

export function Provider({
  children,
  session,
}: {
  children: ReactNode;
  session: Session | null;
}) {
  if (isNeonDataBackend()) {
    return <NeonTree>{children}</NeonTree>;
  }
  return <ConvexTree session={session}>{children}</ConvexTree>;
}
