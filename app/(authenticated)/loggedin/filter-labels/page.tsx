import AppShell from "@/components/nav/AppShell";
import LabelList from "@/components/labels/LabelList";

export default function FilterLabelsPage() {
  return (
    <AppShell navTitle="Filter & Labels" navLink="/loggedin/filter-labels">
      <LabelList />
    </AppShell>
  );
}
