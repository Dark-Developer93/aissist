import type { Metadata } from "next";

import AppShell from "@/components/nav/AppShell";
import WeeklyReview from "@/components/smart/WeeklyReview";

export const metadata: Metadata = { title: "Weekly review · aissist" };

const ReviewPage = () => {
  return (
    <AppShell navTitle="Weekly review" navLink="/loggedin/review">
      <WeeklyReview />
    </AppShell>
  );
};

export default ReviewPage;
