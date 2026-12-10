import { ActivityPanel } from "@/components/admin/ActivityPanel";
import { DEMO_ACTIVITY } from "@/components/admin/demo-data";

export default function AdminPreviewActivityPage() {
  return <ActivityPanel initialData={DEMO_ACTIVITY} />;
}
