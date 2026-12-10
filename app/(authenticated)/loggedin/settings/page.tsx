import type { Metadata } from "next";

import AppShell from "@/components/nav/AppShell";
import SettingsView from "@/components/settings/SettingsView";

export const metadata: Metadata = { title: "Settings · aissist" };

const SettingsPage = () => {
  return (
    <AppShell navTitle="Settings" navLink="/loggedin/settings">
      <SettingsView />
    </AppShell>
  );
};

export default SettingsPage;
