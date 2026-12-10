import AppShell from "@/components/nav/AppShell";
import ProjectList from "@/components/projects/ProjectList";

export default function Projects() {
  return (
    <AppShell navTitle="Projects" navLink="/loggedin/projects">
      <ProjectList />
    </AppShell>
  );
}
