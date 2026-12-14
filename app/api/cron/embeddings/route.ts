import { NextResponse } from "next/server";

import { assertRuntimeDatabase, getDb } from "@/db/client";
import { EMBEDDING_MODEL } from "@/convex/lib/gemini";
import { trackedEmbed } from "@/lib/ai/tracking";
import { canAttemptSoftAiCall } from "@/lib/data/aiCalls";
import {
  listTodosMissingEmbeddings,
  updateTodoEmbedding,
} from "@/lib/data/todos";
import {
  listSubTodosMissingEmbeddings,
  updateSubTodoEmbedding,
} from "@/lib/data/subTodos";

export const runtime = "nodejs";

/**
 * Vercel Cron replacement for Convex `scheduler.runAfter` embedding backfill.
 * Authorize with `Authorization: Bearer $CRON_SECRET`.
 * Soft-skips users who are over the per-minute budget or monthly credits.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    assertRuntimeDatabase();
    const db = getDb();
    const [todoRows, subRows] = await Promise.all([
      listTodosMissingEmbeddings(db, 20),
      listSubTodosMissingEmbeddings(db, 20),
    ]);

    const todoResults = await Promise.allSettled(
      todoRows.map(async (row) => {
        if (
          !(await canAttemptSoftAiCall(db, row.userId, {
            model: EMBEDDING_MODEL,
          }))
        ) {
          throw new Error("skipped: rate limit or quota");
        }
        const values = await trackedEmbed(
          db,
          { userId: row.userId, feature: "embedding" },
          row.taskName,
        );
        await updateTodoEmbedding(db, row.id, values);
      }),
    );
    const subResults = await Promise.allSettled(
      subRows.map(async (row) => {
        if (
          !(await canAttemptSoftAiCall(db, row.userId, {
            model: EMBEDDING_MODEL,
          }))
        ) {
          throw new Error("skipped: rate limit or quota");
        }
        const values = await trackedEmbed(
          db,
          { userId: row.userId, feature: "embedding" },
          row.taskName,
        );
        await updateSubTodoEmbedding(db, row.id, values);
      }),
    );

    const all = [...todoResults, ...subResults];
    const embedded = all.filter((r) => r.status === "fulfilled").length;
    const failed = all.filter((r) => r.status === "rejected").length;

    return NextResponse.json({
      ok: true,
      scanned: todoRows.length + subRows.length,
      embedded,
      failed,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Cron failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
