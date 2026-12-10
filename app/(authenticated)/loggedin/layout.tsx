import { auth } from "@/auth";
import AssistantLauncher from "@/components/assistant/AssistantLauncher";
import { Provider } from "@/components/providers/Provider";

export default async function LoggedInLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const session = await auth();

  return (
    <div className="flex min-h-screen flex-col bg-brand-cream text-brand-ink md:h-dvh md:overflow-hidden">
      <Provider session={session}>
        {children}
        <AssistantLauncher />
      </Provider>
    </div>
  );
}
