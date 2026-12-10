// import OpenAI from "openai";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { v } from "convex/values";

import { api } from "@/convex/_generated/api";
import { action } from "@/convex/_generated/server";

import { Id } from "@/convex/_generated/dataModel";

// const apiKey = process.env.OPEN_AI_KEY;
// const openai = new OpenAI({ apiKey });
const apiKey = process.env.GEMINI_API_KEY as string;
const genAI = new GoogleGenerativeAI(apiKey);

// gemini-1.5-flash was retired by Google; gemini-3.8-flash is the current
// GA Flash model (see PR description for the model ids verified against
// Google's docs).
const GENERATION_MODEL = "gemini-3.8-flash";

// embedding-001 was retired by Google; gemini-embedding-001 is the current
// replacement. It defaults to 3072-dimensional output, but supports
// `outputDimensionality` to match this app's existing 1536-dimension
// Convex vector indexes (see convex/schema.ts).
const EMBEDDING_MODEL = "gemini-embedding-001";
const EMBEDDING_DIMENSIONS = 1536;

export const suggestMissingItemsWithAi = action({
  args: {
    projectId: v.id("projects"),
  },
  handler: async (ctx, { projectId }) => {
    const todos = await ctx.runQuery(api.queries.todos.getTodosByProjectId, {
      projectId,
    });
    const project = await ctx.runQuery(
      api.queries.projects.getProjectByProjectId,
      { projectId }
    );
    const projectName = project?.name || "";

    const model = genAI.getGenerativeModel({ model: GENERATION_MODEL });

    const prompt = `I'm a project manager and I need help identifying missing to-do items. I have a list of existing tasks in JSON format, containing objects with 'taskName' and 'description' properties. I also have a good understanding of the project scope. Can you help me identify 5 additional to-do items for the project with projectName that are not yet included in this list? Please provide these missing items in a separate JSON array with the key 'todos' containing objects with 'taskName', 'description' and 'priority' (1 is low, and 4 is the highest it's of type number)properties. Ensure there are no duplicates between the existing list and the new suggestions.`;

    const result = await model.generateContent([
      prompt,
      JSON.stringify({ todos, projectName }),
    ]);
    const response = result.response;
    const messageContent = response.text();

    console.log({ messageContent });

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
      const AI_LABEL_ID = "jx721pm26fd43f6h237f88v3j170eyb1";

      for (let i = 0; i < items.length; i++) {
        const { taskName, description, priority } = items[i];
        const embedding = await getEmbeddingsWithAI(taskName);
        await ctx.runMutation(api.queries.todos.createATodo, {
          taskName,
          description,
          priority,
          dueDate: new Date().getTime(),
          projectId,
          labelId: AI_LABEL_ID as Id<"labels">,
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
    const todos = await ctx.runQuery(
      api.queries.subTodos.getSubTodosByParentId,
      { parentId }
    );
    const project = await ctx.runQuery(
      api.queries.projects.getProjectByProjectId,
      { projectId }
    );
    const projectName = project?.name || "";

    const model = genAI.getGenerativeModel({ model: GENERATION_MODEL });

    const prompt = `I'm a project manager and I need help identifying missing sub tasks for a parent todo. I have a list of existing sub tasks in JSON format, containing objects with 'taskName' and 'description' properties. I also have a good understanding of the project scope. Can you help me identify 5 additional sub tasks that are not yet included in this list? Please provide these missing items in a separate JSON array with the key 'todos' containing objects with 'taskName' and 'description' and priority (1 is low, and 4 is the highest it's of type number) for each sub task properties. Ensure there are no duplicates between the existing list and the new suggestions.`;

    const result = await model.generateContent([
      prompt,
      JSON.stringify({
        todos,
        projectName,
        parentTodo: { taskName, description },
      }),
    ]);
    const response = result.response;
    const messageContent = response.text();

    console.log({ messageContent });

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
      const AI_LABEL_ID = "jx721pm26fd43f6h237f88v3j170eyb1";

      for (let i = 0; i < items.length; i++) {
        const { taskName, description, priority } = items[i];
        const embedding = await getEmbeddingsWithAI(taskName);
        await ctx.runMutation(api.queries.subTodos.createASubTodo, {
          taskName,
          description,
          priority,
          dueDate: new Date().getTime(),
          projectId,
          parentId,
          labelId: AI_LABEL_ID as Id<"labels">,
          embedding,
        });
      }
    }
  },
});

export const getEmbeddingsWithAI = async (searchText: string) => {
  if (!apiKey) {
    throw new Error("Gemini API Key is not defined");
  }

  const model = genAI.getGenerativeModel({ model: EMBEDDING_MODEL });
  // Not typed directly as EmbedContentRequest: that type predates the
  // `outputDimensionality` field, but the Gemini API itself accepts it and
  // the SDK forwards whatever is passed through untouched.
  const embedContentRequest = {
    content: { role: "user", parts: [{ text: searchText }] },
    outputDimensionality: EMBEDDING_DIMENSIONS,
  };
  const result = await model.embedContent(embedContentRequest);
  const embedding = result.embedding;

  // Unlike the default 3072-dim output, gemini-embedding-001 does not
  // auto-normalize truncated output dimensions, so it must be done here
  // for cosine-similarity vector search to behave correctly.
  // https://ai.google.dev/gemini-api/docs/embeddings
  const norm = Math.sqrt(
    embedding.values.reduce((sum, value) => sum + value * value, 0)
  );
  const normalizedValues =
    norm === 0
      ? embedding.values
      : embedding.values.map((value) => value / norm);

  console.log(
    `Embedding of ${searchText}: , ${normalizedValues.length} dimensions`
  );

  return normalizedValues;
};
