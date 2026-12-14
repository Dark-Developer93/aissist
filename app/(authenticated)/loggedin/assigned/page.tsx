import AppShell from "@/components/nav/AppShell";
import AssignedTodos from "@/components/todos/AssignedTodos";

const AssignedPage = () => {
  return (
    <AppShell navTitle="Assigned to me" navLink="/loggedin/assigned">
      <AssignedTodos />
    </AppShell>
  );
};

export default AssignedPage;
