import type { AppDb } from "@/db/client";
import {
  buildAiCallRecord,
  type CallContext,
  type CallOutcome,
} from "@/lib/ai/activity";
import {
  EMBEDDING_MODEL,
  GENERATION_MODEL,
  embedWithMeta,
  generateTextWithFallback,
  type GenerateRequest,
  type GeminiCallMeta,
} from "@/convex/lib/gemini";
import type { AiCallRecord, AiFeature } from "@/lib/ai/types";
import { recordAiCall } from "@/lib/data/aiCalls";

async function logAiCall(db: AppDb, record: AiCallRecord): Promise<void> {
  try {
    await recordAiCall(db, record);
  } catch (error) {
    console.error("Could not write the AI activity log", error);
  }
}

async function logOutcome(
  db: AppDb,
  context: CallContext,
  startedAt: number,
  outcome: CallOutcome,
): Promise<void> {
  await logAiCall(db, buildAiCallRecord(context, startedAt, outcome));
}

export async function trackedGenerateText(
  db: AppDb,
  who: { userId: string; feature: AiFeature },
  request: GenerateRequest,
): Promise<{ text: string; meta: GeminiCallMeta }> {
  const startedAt = Date.now();
  const context: CallContext = { ...who, operation: "generate" };
  try {
    const result = await generateTextWithFallback(request);
    await logOutcome(db, context, startedAt, { ok: true, meta: result.meta });
    return result;
  } catch (error) {
    await logOutcome(db, context, startedAt, {
      ok: false,
      error,
      defaultModel: GENERATION_MODEL,
    });
    throw error;
  }
}

export async function trackedEmbed(
  db: AppDb,
  who: { userId: string; feature: AiFeature },
  text: string,
): Promise<number[]> {
  const startedAt = Date.now();
  const context: CallContext = { ...who, operation: "embed" };
  try {
    const { values, meta } = await embedWithMeta(text);
    await logOutcome(db, context, startedAt, { ok: true, meta });
    return values;
  } catch (error) {
    await logOutcome(db, context, startedAt, {
      ok: false,
      error,
      defaultModel: EMBEDDING_MODEL,
    });
    throw error;
  }
}
