import { v } from "convex/values";

import { api } from "@/convex/_generated/api";
import { action } from "@/convex/_generated/server";
import {
  checkRateLimit,
  trackedGenerateText,
} from "@/convex/lib/aiTracking";
import { embedContentWithRetry } from "@/convex/lib/gemini";
import { getAuthUserId } from "@/convex/lib/ownership";
import {
  parseSuggestedItems,
  type SuggestedItem,
} from "@/convex/lib/suggestParse";

export type { SuggestedItem };

async function assertNotRateLimited(
  ctx: Parameters<typeof checkRateLimit>[0],
  userId: Parameters<typeof checkRateLimit>[1],
) {
  const limited = await checkRateLimit(ctx, userId);
  if (limited) {
    throw new Error(
      `You're sending requests faster than the free Gemini tier allows. Try again in ${limited.retryAfterSeconds}s.`,
    );
  }
}

/**
 * Suggests missing project tasks. Nothing is saved here — the UI shows the
 * suggestions and the user confirms which ones to create.
 */
export const suggestMissingItemsWithAi = action({
  args: {
    projectId: v.id("projects"),
  },
  handler: async (
    ctx,
    { projectId },
  ): Promise<{ suggestions: SuggestedItem[] }> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new Error("You need to be signed in");
    }
    await assertNotRateLimited(ctx, userId);

    const project = await ctx.runQuery(
      api.queries.projects.getProjectByProjectId,
      { projectId },
    );
    if (!project) {
      throw new Error("Project not found");
    }

    const todos = await ctx.runQuery(api.queries.todos.getTodosByProjectId, {
      projectId,
    });
    const projectName = project.name || "";

    const prompt = `I'm a project manager and I need help identifying missing to-do items. I have a list of existing tasks in JSON format, containing objects with 'taskName' and 'description' properties. I also have a good understanding of the project scope. Can you help me identify 5 additional to-do items for the project with projectName that are not yet included in this list? Please provide these missing items in a separate JSON array with the key 'todos' containing objects with 'taskName', 'description' and 'priority' (1 is low, and 4 is the highest it's of type number)properties. Ensure there are no duplicates between the existing list and the new suggestions.`;

    const { text: messageContent } = await trackedGenerateText(
      ctx,
      { userId, feature: "suggest_tasks" },
      { contents: [prompt, JSON.stringify({ todos, projectName })] },
    );

    if (!messageContent) {
      return { suggestions: [] };
    }
    return { suggestions: parseSuggestedItems(messageContent) };
  },
});

/**
 * Suggests missing sub-tasks. Nothing is saved here — the UI shows the
 * suggestions and the user confirms which ones to create.
 */
export const suggestMissingSubItemsWithAi = action({
  args: {
    projectId: v.id("projects"),
    parentId: v.id("todos"),
    taskName: v.string(),
    description: v.string(),
  },
  handler: async (
    ctx,
    { projectId, parentId, taskName, description },
  ): Promise<{ suggestions: SuggestedItem[] }> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      throw new Error("You need to be signed in");
    }
    await assertNotRateLimited(ctx, userId);

    const project = await ctx.runQuery(
      api.queries.projects.getProjectByProjectId,
      { projectId },
    );
    if (!project) {
      throw new Error("Project not found");
    }

    const parents = await ctx.runQuery(api.queries.todos.getTodosByIds, {
      ids: [parentId],
    });
    if (parents.length === 0) {
      throw new Error("Parent task not found");
    }

    const todos = await ctx.runQuery(
      api.queries.subTodos.getSubTodosByParentId,
      { parentId },
    );
    const projectName = project.name || "";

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

    if (!messageContent) {
      return { suggestions: [] };
    }
    return { suggestions: parseSuggestedItems(messageContent) };
  },
});

/** Kept for callers that only need an embedding (not user-scoped). */
export const getEmbeddingsWithAI = async (searchText: string) => {
  return embedContentWithRetry(searchText);
};
