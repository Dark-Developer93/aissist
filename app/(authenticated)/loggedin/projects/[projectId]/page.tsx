import AppShell from "@/components/nav/AppShell";
import { Id } from "@/convex/_generated/dataModel";
import ProjectTodos from "./ProjectTodos";

export default function ProjectPage({
  params,
}: {
  params: { projectId: Id<"projects"> };
}) {
  return (
    <AppShell navTitle="Project" navLink="/loggedin/projects">
      <ProjectTodos projectId={params.projectId} />
    </AppShell>
  );
}
