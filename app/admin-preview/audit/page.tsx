import { AuditPanel } from "@/components/admin/AuditPanel";
import { DEMO_AUDIT } from "@/components/admin/demo-data";

export default function AdminPreviewAuditPage() {
  return <AuditPanel initialData={DEMO_AUDIT} />;
}
