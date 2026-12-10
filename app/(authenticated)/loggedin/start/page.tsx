import type { Metadata } from "next";

import AppShell from "@/components/nav/AppShell";
import LandingRedirect from "@/components/settings/LandingRedirect";

export const metadata: Metadata = { title: "aissist" };

const StartPage = () => {
  return (
    <AppShell navTitle="aissist" navLink="/loggedin">
      <LandingRedirect />
    </AppShell>
  );
};

export default StartPage;
