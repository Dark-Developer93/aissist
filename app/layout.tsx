import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";

import "@/app/globals.css";
import { fontSans, fontVariables } from "@/lib/fonts";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { Toaster } from "@/components/ui/toaster";

export const metadata: Metadata = {
  title: "AIssist — a to-do list that thinks ahead",
  description:
    "AIssist is a task manager that uses Gemini to suggest the tasks you missed, prioritizes what matters, and keeps every project organized.",
  keywords:
    "AIssist, todo app, task management, AI task suggestions, productivity, Next.js, Neon Postgres",
  // Icons come from app/icon.svg, app/favicon.ico, and app/apple-icon.png
  // via Next.js metadata file conventions. PWA icons live in app/manifest.ts.
};

export const viewport: Viewport = {
  themeColor: "#19140F",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <body className={fontSans.className}>
        <ThemeProvider>
          {children}
          <Toaster />
          <Analytics />
        </ThemeProvider>
      </body>
    </html>
  );
}
