import AppShell from "@/components/nav/AppShell";
import UpcomingTodos from "@/components/todos/UpcomingTodos";

export default function UpcomingPage() {
  return (
    <AppShell navTitle="Upcoming" navLink="/loggedin/upcoming">
      <UpcomingTodos />
    </AppShell>
  );
}
