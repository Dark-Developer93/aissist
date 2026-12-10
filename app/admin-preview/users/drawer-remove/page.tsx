import { UsersPanel } from "@/components/admin/UsersPanel";
import { DEMO_USERS } from "@/components/admin/demo-data";

/** Preview of Remove admin action for another admin account. */
export default function AdminPreviewRemoveAdminDrawerPage() {
  return (
    <UsersPanel
      initialData={DEMO_USERS}
      currentAdminId="u1"
      initialSelectedUserId="u4"
    />
  );
}
