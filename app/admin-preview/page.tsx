import { OverviewPanel } from "@/components/admin/OverviewPanel";
import { DEMO_OVERVIEW } from "@/components/admin/demo-data";

export default function AdminPreviewOverviewPage() {
  return <OverviewPanel initialData={DEMO_OVERVIEW} />;
}
