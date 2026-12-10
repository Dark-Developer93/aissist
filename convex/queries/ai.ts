// import OpenAI from "openai";
import { v } from "convex/values";

import { api, internal } from "@/convex/_generated/api";
import { action } from "@/convex/_generated/server";
import { handleUserId } from "@/convex/auth";
import { embedContentWithRetry } from "@/convex/lib/gemini";
import { trackedEmbed, trackedGenerateText } from "@/convex/lib/aiTracking";

// const apiKey = process.env.OPEN_AI_KEY;
// const openai = new OpenAI({ apiKey });

export const suggestMissingItemsWithAi = action({
  args: {
    projectId: v.id("projects"),
  },
  handler: async (ctx, { projectId }) => {
    const userId = await handleUserId(ctx);
    if (!userId) {
      throw new Error("You need to be signed in");
    }
    const todos = await ctx.runQuery(api.queries.todos.getTodosByProjectId, {
      projectId,
    });
    const project = await ctx.runQuery(
      api.queries.projects.getProjectByProjectId,
      { projectId },
    );
    const projectName = project?.name || "";

    const prompt = `I'm a project manager and I need help identifying missing to-do items. I have a list of existing tasks in JSON format, containing objects with 'taskName' and 'description' properties. I also have a good understanding of the project scope. Can you help me identify 5 additional to-do items for the project with projectName that are not yet included in this list? Please provide these missing items in a separate JSON array with the key 'todos' containing objects with 'taskName', 'description' and 'priority' (1 is low, and 4 is the highest it's of type number)properties. Ensure there are no duplicates between the existing list and the new suggestions.`;

    const { text: messageContent } = await trackedGenerateText(
      ctx,
      { userId, feature: "suggest_tasks" },
      { contents: [prompt, JSON.stringify({ todos, projectName })] },
    );

    if (messageContent) {
      const parseAIResponse = (content: string) => {
        const jsonMatch = content.match(/```json\n([\s\S]*?)\n```/);
        if (jsonMatch && jsonMatch[1]) {
          try {
            return JSON.parse(jsonMatch[1])?.todos ?? [];
          } catch (error) {
            console.error("Failed to parse AI response:", error);
            return [];
          }
        }
        return [];
      };

      const items = parseAIResponse(messageContent);
      const aiLabelId = await ctx.runQuery(
        internal.queries.labels.getAiLabelId,
      );
      if (!aiLabelId) {
        throw new Error("The system label for AI suggestions is missing");
      }

      for (let i = 0; i < items.length; i++) {
        const { taskName, description, priority } = items[i];
        const embedding = await trackedEmbed(
          ctx,
          { userId, feature: "suggest_tasks" },
          taskName,
        );
        await ctx.runMutation(api.queries.todos.createATodo, {
          taskName,
          description,
          priority,
          dueDate: new Date().getTime(),
          projectId,
          labelId: aiLabelId,
          embedding,
        });
      }
    }
  },
});

export const suggestMissingSubItemsWithAi = action({
  args: {
    projectId: v.id("projects"),
    parentId: v.id("todos"),
    taskName: v.string(),
    description: v.string(),
  },
  handler: async (ctx, { projectId, parentId, taskName, description }) => {
    const userId = await handleUserId(ctx);
    if (!userId) {
      throw new Error("You need to be signed in");
    }
    const todos = await ctx.runQuery(
      api.queries.subTodos.getSubTodosByParentId,
      { parentId },
    );
    const project = await ctx.runQuery(
      api.queries.projects.getProjectByProjectId,
      { projectId },
    );
    const projectName = project?.name || "";

    const prompt = `I'm a project manager and I need help identifying missing sub tasks for a parent todo. I have a list of existing sub tasks in JSON format, containing objects with 'taskName' and 'description' properties. I also have a good understanding of the project scope. Can you help me identify 5 additional sub tasks that are not yet included in this list? Please provide these missing items in a separate JSON array with the key 'todos' containing objects with 'taskName' and 'description' and priority (1 is low, and 4 is the highest it's of type number) for each sub task properties. Ensure there are no duplicates between the existing list and the new suggestions.`;

    const { text: messageContent } = await trackedGenerateText(
      ctx,
      { userId, feature: "suggest_subtasks" },
      {
        contents: [
          prompt,
          JSON.stringify({
            todos,
            projectName,
            parentTodo: { taskName, description },
          }),
        ],
      },
    );

    if (messageContent) {
      const parseAIResponse = (content: string) => {
        const jsonMatch = content.match(/```json\n([\s\S]*?)\n```/);
        if (jsonMatch && jsonMatch[1]) {
          try {
            return JSON.parse(jsonMatch[1])?.todos ?? [];
          } catch (error) {
            console.error("Failed to parse AI response:", error);
            return [];
          }
        }
        return [];
      };

      const items = parseAIResponse(messageContent);
      const aiLabelId = await ctx.runQuery(
        internal.queries.labels.getAiLabelId,
      );
      if (!aiLabelId) {
        throw new Error("The system label for AI suggestions is missing");
      }

      for (let i = 0; i < items.length; i++) {
        const { taskName, description, priority } = items[i];
        const embedding = await trackedEmbed(
          ctx,
          { userId, feature: "suggest_subtasks" },
          taskName,
        );
        await ctx.runMutation(api.queries.subTodos.createASubTodo, {
          taskName,
          description,
          priority,
          dueDate: new Date().getTime(),
          projectId,
          parentId,
          labelId: aiLabelId,
          embedding,
        });
      }
    }
  },
});

export const getEmbeddingsWithAI = async (searchText: string) => {
  return embedContentWithRetry(searchText);
};
