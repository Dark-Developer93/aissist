import { notFound } from "next/navigation";

import { AdminShell } from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";

/**
 * Unguarded visual preview for screenshots / design review.
 * Disabled unless ADMIN_UI_DEMO=1 (never enable in production).
 */
export default function AdminPreviewLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (process.env.ADMIN_UI_DEMO !== "1") {
    notFound();
  }
  return <AdminShell>{children}</AdminShell>;
}
