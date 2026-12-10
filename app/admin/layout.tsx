import { AdminShell } from "@/components/admin/AdminShell";
import { handleAdminGateError } from "@/lib/admin/gate";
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
    handleAdminGateError(error);
  }

  return <AdminShell>{children}</AdminShell>;
}
