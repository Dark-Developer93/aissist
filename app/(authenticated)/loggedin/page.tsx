import AppShell from "@/components/nav/AppShell";
import TodoList from "@/components/todos/TodoList";

const LoggedInPage = () => {
  return (
    <AppShell navTitle="Inbox" navLink="/loggedin">
      <TodoList />
    </AppShell>
  );
};

export default LoggedInPage;
