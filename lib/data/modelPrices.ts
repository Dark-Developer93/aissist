import type { AppDb } from "@/db/client";
import { modelPrices } from "@/db/schema";
import { SEED_MODEL_PRICES, type ModelPriceRow } from "@/lib/ai/pricing";

/**
 * Short-lived in-process cache for `model_prices` rows so every tracked AI
 * call doesn't hit the database just to price itself (prices change rarely
 * — new dated rows are added by migration, not at runtime).
 */
const CACHE_TTL_MS = 60_000;

let cache: { rows: ModelPriceRow[]; expiresAt: number } | null = null;

function toRow(row: {
  model: string;
  effectiveFrom: Date;
  effectiveTo: Date | null;
  inputUsdPer1m: number;
  cachedInputUsdPer1m: number | null;
  outputUsdPer1m: number;
}): ModelPriceRow {
  return {
    model: row.model,
    effectiveFrom: row.effectiveFrom,
    effectiveTo: row.effectiveTo,
    inputUsdPer1m: row.inputUsdPer1m,
    cachedInputUsdPer1m: row.cachedInputUsdPer1m,
    outputUsdPer1m: row.outputUsdPer1m,
  };
}

/**
 * All `model_prices` rows, cached for `CACHE_TTL_MS`. Falls back to the
 * hard-coded `SEED_MODEL_PRICES` (same values as the seed migration) when
 * the table is empty or the query fails, so pricing never silently breaks.
 */
export async function getModelPrices(db: AppDb): Promise<ModelPriceRow[]> {
  const now = Date.now();
  if (cache && cache.expiresAt > now) {
    return cache.rows;
  }
  try {
    const rows = await db.select().from(modelPrices);
    const parsed = rows.length > 0 ? rows.map(toRow) : [...SEED_MODEL_PRICES];
    cache = { rows: parsed, expiresAt: now + CACHE_TTL_MS };
    return parsed;
  } catch (error) {
    console.error("Could not load model_prices; using seed defaults", error);
    return [...SEED_MODEL_PRICES];
  }
}

/** Test helper: clear the price cache between test cases. */
export function resetModelPriceCacheForTests(): void {
  cache = null;
}
