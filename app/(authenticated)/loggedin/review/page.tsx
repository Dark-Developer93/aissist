import type { Metadata } from "next";

import MobileNav from "@/components/nav/MobileNav";
import Sidebar from "@/components/nav/Sidebar";
import WeeklyReview from "@/components/smart/WeeklyReview";

export const metadata: Metadata = { title: "Weekly review · aissist" };

const ReviewPage = () => {
  return (
    <div className="grid min-h-screen w-full md:grid-cols-[220px_1fr] lg:grid-cols-[280px_1fr]">
      <Sidebar />
      <div className="flex min-w-0 flex-col">
        <MobileNav navTitle="Weekly review" navLink="/loggedin/review" />
        <main className="flex flex-1 flex-col gap-4 p-4 pb-24 lg:px-8 xl:px-40">
          <WeeklyReview />
        </main>
      </div>
    </div>
  );
};

export default ReviewPage;
