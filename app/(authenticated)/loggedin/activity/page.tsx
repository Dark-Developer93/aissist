import type { Metadata } from "next";

import ActivityView from "@/components/activity/ActivityView";
import MobileNav from "@/components/nav/MobileNav";
import Sidebar from "@/components/nav/Sidebar";

export const metadata: Metadata = { title: "AI activity · aissist" };

const ActivityPage = () => {
  return (
    <div className="grid min-h-screen w-full md:grid-cols-[220px_1fr] lg:grid-cols-[280px_1fr]">
      <Sidebar />
      <div className="flex min-w-0 flex-col">
        <MobileNav navTitle="AI activity" navLink="/loggedin/activity" />
        <main className="flex flex-1 flex-col gap-4 bg-brand-cream/40 p-4 pb-24 lg:px-8">
          <ActivityView />
        </main>
      </div>
    </div>
  );
};

export default ActivityPage;
