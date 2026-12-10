import AssistantLauncher from "@/components/assistant/AssistantLauncher";
import { Provider } from "@/components/providers/Provider";
import { isNeonDataBackend } from "@/lib/data/backend";

export default async function LoggedInLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Neon mode uses Better Auth cookies — skip NextAuth session fetch (and the
  // /api/auth/session 404 + Convex UntrustedHost noise that came with it).
  let session = null;
  if (!isNeonDataBackend()) {
    const { auth } = await import("@/auth");
    session = await auth();
  }

  return (
    <div className="flex min-h-screen flex-col bg-brand-cream text-brand-ink md:h-dvh md:overflow-hidden">
      <Provider session={session}>
        {children}
        <AssistantLauncher />
      </Provider>
    </div>
  );
}
