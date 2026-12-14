import { UsagePanel } from "@/components/admin/UsagePanel";
import { DEMO_USAGE } from "@/components/admin/demo-data";

export default function AdminPreviewUsagePage() {
  return <UsagePanel initialData={DEMO_USAGE} />;
}
