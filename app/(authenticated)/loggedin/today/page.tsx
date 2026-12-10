import AppShell from "@/components/nav/AppShell";
import TodayTodos from "@/components/todos/TodayTodos";

const TodayPage = () => {
  return (
    <AppShell navTitle="Today" navLink="/loggedin/today">
      <TodayTodos />
    </AppShell>
  );
};

export default TodayPage;
