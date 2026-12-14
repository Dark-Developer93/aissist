import type { AppDb } from "@/db/client";
import {
  buildAiCallRecord,
  type CallContext,
  type CallOutcome,
} from "@/lib/ai/activity";
import {
  EMBEDDING_MODEL,
  FALLBACK_GENERATION_MODEL,
  GENERATION_MODEL,
  embedWithMeta,
  generateTextWithFallback,
  type GenerateRequest,
  type GeminiCallMeta,
} from "@/convex/lib/gemini";
import { computeCostMicroUsd, creditsForCost } from "@/lib/ai/pricing";
import type { AiCallRecord, AiFeature } from "@/lib/ai/types";
import { recordAiCall } from "@/lib/data/aiCalls";
import { resolveGenerationModel } from "@/lib/data/freeTierGuard";
import { getModelPrices } from "@/lib/data/modelPrices";

/**
 * Fills in `costMicroUsd`/`credits` from token usage + `model_prices`
 * before the row is written. Only successful calls carry token counts
 * (see `buildAiCallRecord`), so a failed call always costs/charges 0.
 */
async function priceAiCall(
  db: AppDb,
  record: AiCallRecord,
): Promise<AiCallRecord> {
  if (record.status !== "success") {
    return { ...record, costMicroUsd: 0, credits: 0 };
  }
  const prices = await getModelPrices(db);
  const costMicroUsd = computeCostMicroUsd(record, prices);
  const credits = creditsForCost(costMicroUsd, record.operation);
  return { ...record, costMicroUsd: costMicroUsd ?? 0, credits };
}

async function logAiCall(db: AppDb, record: AiCallRecord): Promise<void> {
  try {
    const priced = await priceAiCall(db, record);
    await recordAiCall(db, priced);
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
  who: { userId: string; feature: AiFeature; orgId?: string | null },
  request: GenerateRequest,
): Promise<{ text: string; meta: GeminiCallMeta }> {
  const startedAt = Date.now();
  const context: CallContext = { ...who, operation: "generate" };
  const preferredModel = await resolveGenerationModel(db, who.userId).catch(
    () => GENERATION_MODEL,
  );
  // Free users on flash-lite must not fall back to flash (20 RPD pool).
  const allowFallback = preferredModel === GENERATION_MODEL;
  try {
    const result = await generateTextWithFallback(request, {
      preferredModel,
      allowFallback,
    });
    await logOutcome(db, context, startedAt, { ok: true, meta: result.meta });
    return result;
  } catch (error) {
    await logOutcome(db, context, startedAt, {
      ok: false,
      error,
      defaultModel: preferredModel || FALLBACK_GENERATION_MODEL,
    });
    throw error;
  }
}

export async function trackedEmbed(
  db: AppDb,
  who: { userId: string; feature: AiFeature; orgId?: string | null },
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
