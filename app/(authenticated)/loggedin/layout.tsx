import type { Metadata } from "next";

import { auth } from "@/auth";
import AssistantLauncher from "@/components/assistant/AssistantLauncher";
import { Provider } from "@/components/providers/Provider";

export const metadata: Metadata = {
  icons: {
    icon: "/favicon.ico",
    shortcut: "/favicon-16x16.png",
    apple: "/apple-touch-icon.png",
  },
};

export default async function LoggedInLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();

  return (
    <div className="flex min-h-screen flex-col bg-brand-cream text-brand-ink dark:bg-background dark:text-foreground">
      <Provider session={session}>
        {children}
        <AssistantLauncher />
      </Provider>
    </div>
  );
}
