import { UsersPanel } from "@/components/admin/UsersPanel";
import { requireAdmin } from "@/lib/admin/require-admin";

export default async function AdminUsersPage() {
  const admin = await requireAdmin();
  return <UsersPanel currentAdminId={admin.id} />;
}
