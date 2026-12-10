import { UsersPanel } from "@/components/admin/UsersPanel";
import { DEMO_USERS } from "@/components/admin/demo-data";

/** Preview of the user detail drawer with make/remove admin actions visible. */
export default function AdminPreviewUserDrawerPage() {
  return (
    <UsersPanel
      initialData={DEMO_USERS}
      currentAdminId="u1"
      initialSelectedUserId="u2"
    />
  );
}
