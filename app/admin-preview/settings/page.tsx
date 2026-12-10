import { SettingsPanel } from "@/components/admin/SettingsPanel";
import { DEMO_SETTINGS } from "@/components/admin/demo-data";

export default function AdminPreviewSettingsPage() {
  return <SettingsPanel initialData={DEMO_SETTINGS} />;
}
