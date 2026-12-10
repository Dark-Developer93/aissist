import AppShell from "@/components/nav/AppShell";
import { Id } from "@/convex/_generated/dataModel";
import LabelTodos from "./LabelTodos";

export default function LabelPage({
  params,
}: {
  params: { labelId: Id<"labels"> };
}) {
  return (
    <AppShell navTitle="Label" navLink="/loggedin/filter-labels">
      <LabelTodos labelId={params.labelId} />
    </AppShell>
  );
}
