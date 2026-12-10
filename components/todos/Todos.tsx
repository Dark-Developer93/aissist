import React, { useState } from "react";
import { useMutation } from "convex/react";

import { api } from "@/convex/_generated/api";
import { Doc } from "@/convex/_generated/dataModel";
import AddTaskDialog from "@/components/add-tasks/AddTaskDialog";
import { isNeonDataBackend } from "@/lib/data/backend";
import type { TodoDto } from "@/lib/data/types";
import { useToggleTodoMutation } from "@/lib/query/hooks";
import { useToast } from "@/hooks/use-toast";
import Task from "./Task";

type TodoItem = Doc<"todos"> | TodoDto;

interface TodosProps {
  items: Array<TodoItem>;
  isoverdue?: boolean;
}

const Todos = ({ items, isoverdue }: TodosProps) => {
  const { toast } = useToast();
  const neon = isNeonDataBackend();
  const checkATodo = useMutation(api.queries.todos.checkATodo);
  const unCheckATodo = useMutation(api.queries.todos.unCheckATodo);
  const toggleNeon = useToggleTodoMutation();

  const [loadingTasks, setLoadingTasks] = useState<Record<string, boolean>>({});

  const handleOnChangeTodo = async (task: TodoItem) => {
    setLoadingTasks((prev) => ({ ...prev, [task._id]: true }));
    try {
      if (neon) {
        await toggleNeon.mutateAsync({
          taskId: task._id,
          isCompleted: !task.isCompleted,
        });
      } else if (task.isCompleted) {
        await unCheckATodo({ taskId: task._id as Doc<"todos">["_id"] });
      } else {
        await checkATodo({ taskId: task._id as Doc<"todos">["_id"] });
      }
      if (!task.isCompleted) {
        toast({
          title: "Task completed",
          duration: 3000,
        });
      }
    } finally {
      setLoadingTasks((prev) => ({ ...prev, [task._id]: false }));
    }
  };

  return items.map((task) => (
    <Task
      key={task._id}
      data={task as Doc<"todos">}
      isCompleted={task.isCompleted}
      isoverdue={isoverdue}
      handleOnChange={() => handleOnChangeTodo(task)}
      isLoading={loadingTasks[task._id]}
      details={<AddTaskDialog data={task as Doc<"todos">} />}
    />
  ));
};

export default Todos;
