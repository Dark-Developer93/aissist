import { v } from "convex/values";

import { internal } from "../_generated/api";
import {
  internalAction,
  internalMutation,
  internalQuery,
} from "../_generated/server";
import { embedContentWithRetry, isValidEmbedding } from "../lib/gemini";

/**
 * One-off, re-runnable backfill for task embeddings.
 *
 * Tasks saved before the move to gemini-embedding-001 have no embedding or
 * a 768-dimension one from the retired model. Those are invisible to the
 * 1536-dimension `by_embedding` vector indexes, so search never finds them.
 * This walks `todos` and `subTodos` page by page and regenerates any
 * embedding that is missing or not a valid 1536-length unit vector.
 *
 * Safe to rerun: rows that already have a valid embedding are skipped, and
 * a row is only patched if its task name hasn't changed since it was read.
 *
 * Internal only (not callable from the browser). Run it from the CLI:
 *   npx convex run migrations/embeddings:embeddingStats
 *   npx convex run migrations/embeddings:backfillEmbeddings '{"dryRun": true}'
 *   npx convex run migrations/embeddings:backfillEmbeddings
 */

const tableValidator = v.union(v.literal("todos"), v.literal("subTodos"));
type Table = "todos" | "subTodos";

const DEFAULT_BATCH_SIZE = 25;
const MAX_BATCH_SIZE = 100;

type PageItem = { id: string; taskName: string };

export const listTasksNeedingEmbedding = internalQuery({
  args: {
    table: tableValidator,
    cursor: v.union(v.string(), v.null()),
    numItems: v.number(),
  },
  handler: async (ctx, { table, cursor, numItems }) => {
    const result = await ctx.db.query(table).paginate({ cursor, numItems });

    const needsEmbedding: PageItem[] = result.page
      .filter((doc) => !isValidEmbedding(doc.embedding))
      .map((doc) => ({ id: doc._id, taskName: doc.taskName }));

    return {
      scanned: result.page.length,
      needsEmbedding,
      continueCursor: result.continueCursor,
      isDone: result.isDone,
    };
  },
});

export const setTaskEmbedding = internalMutation({
  args: {
    table: tableValidator,
    id: v.string(),
    taskName: v.string(),
    embedding: v.array(v.float64()),
  },
  handler: async (ctx, { table, id, taskName, embedding }) => {
    if (!isValidEmbedding(embedding)) {
      throw new Error("Refusing to store an invalid embedding");
    }
    const docId = ctx.db.normalizeId(table, id);
    if (!docId) {
      return "missing" as const;
    }
    const doc = await ctx.db.get(docId);
    if (!doc) {
      return "missing" as const;
    }
    if (doc.taskName !== taskName) {
      // Renamed while the backfill was running; the next run will embed
      // the new name.
      return "changed" as const;
    }
    await ctx.db.patch(docId, { embedding });
    return "updated" as const;
  },
});

/** Read-only: how many rows in each table have a usable embedding. */
export const embeddingStats = internalQuery({
  args: {},
  handler: async (ctx) => {
    const count = async (table: Table) => {
      const docs = await ctx.db.query(table).collect();
      const valid = docs.filter((doc) => isValidEmbedding(doc.embedding));
      return {
        total: docs.length,
        valid: valid.length,
        missing: docs.filter((doc) => !doc.embedding).length,
        invalid:
          docs.length -
          valid.length -
          docs.filter((doc) => !doc.embedding).length,
      };
    };
    return { todos: await count("todos"), subTodos: await count("subTodos") };
  },
});

type BatchResult = {
  table: Table;
  scanned: number;
  needingEmbedding: number;
  updated: number;
  skipped: number;
  failed: number;
  dryRun: boolean;
  scheduledNextBatch: boolean;
};

/**
 * Processes one page of `table` (default: todos), then schedules itself for
 * the next page, and moves on to `subTodos` when `todos` is done. Each
 * batch runs in its own action, so no single run gets near Convex's
 * action time limit. Embeddings are generated one at a time through
 * `embedContentWithRetry` to stay friendly to the free-tier rate limit.
 */
export const backfillEmbeddings = internalAction({
  args: {
    table: v.optional(tableValidator),
    cursor: v.optional(v.union(v.string(), v.null())),
    batchSize: v.optional(v.number()),
    dryRun: v.optional(v.boolean()),
  },
  handler: async (ctx, args): Promise<BatchResult> => {
    const table: Table = args.table ?? "todos";
    const dryRun = args.dryRun ?? false;
    const numItems = Math.min(
      Math.max(Math.floor(args.batchSize ?? DEFAULT_BATCH_SIZE), 1),
      MAX_BATCH_SIZE,
    );

    const page = await ctx.runQuery(
      internal.migrations.embeddings.listTasksNeedingEmbedding,
      { table, cursor: args.cursor ?? null, numItems },
    );

    let updated = 0;
    let skipped = 0;
    let failed = 0;

    if (!dryRun) {
      for (const item of page.needsEmbedding) {
        try {
          // eslint-disable-next-line no-await-in-loop
          const embedding = await embedContentWithRetry(item.taskName);
          // eslint-disable-next-line no-await-in-loop
          const outcome = await ctx.runMutation(
            internal.migrations.embeddings.setTaskEmbedding,
            { table, id: item.id, taskName: item.taskName, embedding },
          );
          if (outcome === "updated") {
            updated += 1;
          } else {
            skipped += 1;
          }
        } catch (error) {
          failed += 1;
          console.error(
            `backfillEmbeddings: failed to embed ${table} ${item.id}:`,
            error instanceof Error ? error.message : error,
          );
        }
      }
    }

    let scheduledNextBatch = false;
    if (!page.isDone) {
      await ctx.scheduler.runAfter(
        0,
        internal.migrations.embeddings.backfillEmbeddings,
        { table, cursor: page.continueCursor, batchSize: numItems, dryRun },
      );
      scheduledNextBatch = true;
    } else if (table === "todos") {
      await ctx.scheduler.runAfter(
        0,
        internal.migrations.embeddings.backfillEmbeddings,
        { table: "subTodos", cursor: null, batchSize: numItems, dryRun },
      );
      scheduledNextBatch = true;
    }

    const result: BatchResult = {
      table,
      scanned: page.scanned,
      needingEmbedding: page.needsEmbedding.length,
      updated,
      skipped,
      failed,
      dryRun,
      scheduledNextBatch,
    };
    console.log("backfillEmbeddings batch", JSON.stringify(result));
    return result;
  },
});
