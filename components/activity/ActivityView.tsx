"use client";

import { useState } from "react";
import { notFound } from "next/navigation";
import { useQuery } from "convex/react";
import { Loader2 } from "lucide-react";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { isNeonDataBackend } from "@/lib/data/backend";
import {
  useNeonActivityList,
  useNeonActivityStats,
  useNeonAdminMe,
} from "@/lib/query/hooks";
import ActivityDashboard, {
  type ActivityRow,
  type ActivityStats,
  type ActivityUser,
} from "./ActivityDashboard";

/**
 * Admin-only. Non-admins (and signed-out visitors) get the 404 page. This
 * is only the UI side: the Convex queries reject non-admins themselves.
 */
function ActivityViewConvex() {
  const isAdmin = useQuery(api.admin.viewerIsAdmin);
  const [userId, setUserId] = useState<Id<"users"> | null>(null);
  const admin = isAdmin === true;
  const list = useQuery(
    api.aiCalls.listForAdmin,
    admin ? { limit: 100, ...(userId ? { userId } : {}) } : "skip",
  );
  const stats = useQuery(
    api.aiCalls.statsForAdmin,
    admin ? { ...(userId ? { userId } : {}) } : "skip",
  );

  if (isAdmin === false) {
    notFound();
  }
  if (isAdmin === undefined) {
    return (
      <p
        role="status"
        className="flex items-center gap-2 text-sm text-brand-muted"
      >
        <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
        Loading…
      </p>
    );
  }
  return (
    <ActivityDashboard
      rows={list?.calls}
      stats={stats}
      users={list?.users ?? []}
      selectedUserId={userId}
      onSelectUser={(id) => setUserId(id as Id<"users"> | null)}
    />
  );
}

function ActivityViewNeon() {
  const me = useNeonAdminMe();
  const [userId, setUserId] = useState<string | null>(null);
  const admin = me.data?.isAdmin === true;
  const list = useNeonActivityList(userId, admin);
  const stats = useNeonActivityStats(userId, admin);

  if (me.isError || me.data?.isAdmin === false) {
    notFound();
  }
  if (me.isLoading || me.data === undefined) {
    return (
      <p
        role="status"
        className="flex items-center gap-2 text-sm text-brand-muted"
      >
        <Loader2 aria-hidden className="h-4 w-4 animate-spin" />
        Loading…
      </p>
    );
  }

  const listPayload = list.data as
    | { calls?: ActivityRow[]; users?: ActivityUser[] }
    | undefined;
  const statsPayload = stats.data as ActivityStats | undefined;

  return (
    <ActivityDashboard
      rows={listPayload?.calls}
      stats={statsPayload}
      users={listPayload?.users ?? []}
      selectedUserId={userId}
      onSelectUser={(id) => setUserId(id)}
    />
  );
}

export default function ActivityView() {
  if (isNeonDataBackend()) return <ActivityViewNeon />;
  return <ActivityViewConvex />;
}
