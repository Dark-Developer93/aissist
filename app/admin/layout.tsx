import { notFound, redirect } from "next/navigation";

import { AdminShell } from "@/components/admin/AdminShell";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth-errors";
import { requireAdmin } from "@/lib/admin/require-admin";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  try {
    await requireAdmin();
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      redirect("/auth/login?next=/admin");
    }
    if (error instanceof ForbiddenError) {
      notFound();
    }
    throw error;
  }

  return <AdminShell>{children}</AdminShell>;
}
