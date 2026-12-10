"use client";

import { useState } from "react";
import { notFound } from "next/navigation";
import { useQuery } from "convex/react";
import { Loader2 } from "lucide-react";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import ActivityDashboard from "./ActivityDashboard";

/**
 * Admin-only. Non-admins (and signed-out visitors) get the 404 page. This
 * is only the UI side: the Convex queries reject non-admins themselves.
 */
const ActivityView = () => {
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
};

export default ActivityView;
