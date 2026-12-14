import AppShell from "@/components/nav/AppShell";
import OrgAdminPage from "@/components/orgs/OrgAdminPage";

type Params = { params: { orgId: string } };

const OrgSettingsPage = ({ params }: Params) => {
  return (
    <AppShell navTitle="Organization" navLink={`/loggedin/org/${params.orgId}`}>
      <OrgAdminPage orgId={params.orgId} />
    </AppShell>
  );
};

export default OrgSettingsPage;
