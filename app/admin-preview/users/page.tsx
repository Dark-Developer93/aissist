import { UsersPanel } from "@/components/admin/UsersPanel";
import { DEMO_USERS } from "@/components/admin/demo-data";

export default function AdminPreviewUsersPage() {
  return <UsersPanel initialData={DEMO_USERS} currentAdminId="u1" />;
}
