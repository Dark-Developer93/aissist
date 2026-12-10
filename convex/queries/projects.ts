import { v } from "convex/values";
import { action, mutation, query } from "../_generated/server";
import { api } from "../_generated/api";
import { Doc } from "../_generated/dataModel";
import { DEFAULT_PROJECT_NAME, findSystemProject } from "../lib/systemData";
import {
  getAuthUserId,
  getOwnedUserProject,
  getReadableProject,
} from "../lib/ownership";
import { deleteOwnedSubTodosForProject } from "../lib/taskLifecycle";

export const getProjects = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (userId) {
      const userProjects = await ctx.db
        .query("projects")
        .filter((q) => q.eq(q.field("userId"), userId))
        .collect();

      const systemProjects = await ctx.db
        .query("projects")
        .filter((q) => q.eq(q.field("type"), "system"))
        .collect();

      return [...systemProjects, ...userProjects];
    }
    return [];
  },
});

export const getProjectByProjectId = query({
  args: {
    projectId: v.id("projects"),
  },
  handler: async (ctx, { projectId }) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return null;
    }
    return getReadableProject(ctx, projectId, userId);
  },
});

/** The project new tasks default to ("Get Started"). */
export const getDefaultProject = query({
  args: {},
  handler: async (ctx) => {
    const userId = await getAuthUserId(ctx);
    if (!userId) {
      return null;
    }
    return findSystemProject(ctx, DEFAULT_PROJECT_NAME);
  },
});

export const createAProject = mutation({
  args: {
    name: v.string(),
  },
  handler: async (ctx, { name }) => {
    try {
      const userId = await getAuthUserId(ctx);
      if (userId) {
        const newTaskId = await ctx.db.insert("projects", {
          userId,
          name,
          type: "user",
        });
        return newTaskId;
      }

      return null;
    } catch (err) {
      console.log("Error occurred during createAProject mutation", err);

      return null;
    }
  },
});

export const deleteProject = mutation({
  args: {
    projectId: v.id("projects"),
  },
  handler: async (ctx, { projectId }) => {
    try {
      const userId = await getAuthUserId(ctx);
      if (!userId) {
        return null;
      }
      const project = await getOwnedUserProject(ctx, projectId, userId);
      if (!project) {
        return null;
      }
      // Catch any sub-todos left after parent-task deletes (or orphans).
      await deleteOwnedSubTodosForProject(ctx, projectId, userId);
      await ctx.db.delete(projectId);
      return projectId;
    } catch (err) {
      console.log("Error occurred during deleteProject mutation", err);

      return null;
    }
  },
});

export const deleteProjectAndItsTasks = action({
  args: {
    projectId: v.id("projects"),
  },
  handler: async (ctx, { projectId }) => {
    try {
      const userId = await getAuthUserId(ctx);
      if (!userId) {
        throw new Error("You need to be signed in");
      }

      const project = await ctx.runQuery(
        api.queries.projects.getProjectByProjectId,
        { projectId },
      );
      // System projects are readable but must not be deleted.
      if (!project || project.type !== "user" || project.userId !== userId) {
        throw new Error("Project not found");
      }

      const allTasks = await ctx.runQuery(
        api.queries.todos.getTodosByProjectId,
        {
          projectId,
        },
      );

      const results = await Promise.allSettled(
        allTasks.map(async (task: Doc<"todos">) =>
          ctx.runMutation(api.queries.todos.deleteATodo, {
            taskId: task._id,
          }),
        ),
      );

      // deleteATodo catches its own errors and resolves to null, so a
      // failed delete can be "fulfilled" with null as well as "rejected".
      const failedCount = results.filter(
        (result) => result.status === "rejected" || result.value === null,
      ).length;

      if (failedCount > 0) {
        // Keep the project so its remaining tasks aren't orphaned.
        throw new Error(
          `Failed to delete ${failedCount} of ${allTasks.length} tasks; the project was not deleted`,
        );
      }

      const deleted = await ctx.runMutation(
        api.queries.projects.deleteProject,
        {
          projectId,
        },
      );
      if (!deleted) {
        throw new Error("Could not delete the project");
      }
    } catch (err) {
      console.error("Error deleting tasks and projects", err);
      throw err;
    }
  },
});
