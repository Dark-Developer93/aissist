"use client";

import { ReactNode } from "react";
import { SessionProvider } from "next-auth/react";
import { Session } from "next-auth";
import { ConvexProviderWithAuth, ConvexReactClient } from "convex/react";

import { AddTaskProvider } from "@/components/add-tasks/AddTaskProvider";
import AddTaskFab from "@/components/add-tasks/AddTaskFab";
import { PreferencesProvider } from "@/components/providers/PreferencesProvider";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { useConvexAuth } from "../../hooks/useConvexAuth";

const convex = new ConvexReactClient(process.env.NEXT_PUBLIC_CONVEX_URL!);

export function Provider({
  children,
  session,
}: {
  children: ReactNode;
  session: Session | null;
}) {
  return (
    <SessionProvider session={session}>
      <QueryProvider>
        <ConvexProviderWithAuth client={convex} useAuth={useConvexAuth}>
          <PreferencesProvider>
            <AddTaskProvider>
              {children}
              <AddTaskFab />
            </AddTaskProvider>
          </PreferencesProvider>
        </ConvexProviderWithAuth>
      </QueryProvider>
    </SessionProvider>
  );
}
