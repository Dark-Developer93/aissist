import type { Metadata } from "next";

import ActivityView from "@/components/activity/ActivityView";
import AppShell from "@/components/nav/AppShell";

export const metadata: Metadata = { title: "AI activity · aissist" };

const ActivityPage = () => {
  return (
    <AppShell navTitle="AI activity" navLink="/loggedin/activity">
      <ActivityView />
    </AppShell>
  );
};

export default ActivityPage;
