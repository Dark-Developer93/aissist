"use client";

import { useQuery } from "convex/react";

import { api } from "@/convex/_generated/api";
import ActivityDashboard from "./ActivityDashboard";

const ActivityView = () => {
  const rows = useQuery(api.aiCalls.listMine, { limit: 100 });
  const stats = useQuery(api.aiCalls.statsMine);
  return <ActivityDashboard rows={rows} stats={stats} />;
};

export default ActivityView;
