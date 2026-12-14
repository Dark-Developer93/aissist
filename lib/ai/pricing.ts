import {
  GENERATION_MODEL,
  FALLBACK_GENERATION_MODEL,
  EMBEDDING_MODEL,
} from "@/convex/lib/gemini";

/**
 * Model cost tables and the pure cost/credit math for Phase 4 billing.
 * Dollar amounts live only here and in `modelPrices` seed rows (db/schema +
 * the matching drizzle migration) — never hard-coded anywhere else.
 */

/** 1 credit = $0.001 of model cost = 1000 micro-USD. */
export const MICRO_USD_PER_CREDIT = 1_000;

export type ModelPriceRow = {
  model: string;
  /** Inclusive. */
  effectiveFrom: Date;
  /** Exclusive, or null for "still in effect". */
  effectiveTo: Date | null;
  inputUsdPer1m: number;
  cachedInputUsdPer1m: number | null;
  outputUsdPer1m: number;
};

/**
 * Seed data for the `model_prices` table (also used as the in-process
 * fallback when the table hasn't been seeded yet, e.g. a fresh test db).
 * USD per 1,000,000 tokens. Source: Google's published Gemini API pricing,
 * verified against the model ids this app actually calls
 * (`convex/lib/gemini.ts`): the primary + fallback generation models and
 * the embedding model.
 */
// Far-past "always in effect until superseded" start, so no real aiCalls
// row (all created well after this) can ever fall outside a priced window.
const EPOCH = new Date("1970-01-01T00:00:00.000Z");
const GEMINI_3_8_FLASH_2027_REPRICE = new Date("2027-01-01T00:00:00.000Z");

export const SEED_MODEL_PRICES: readonly ModelPriceRow[] = [
  {
    model: GENERATION_MODEL, // "gemini-3.8-flash"
    effectiveFrom: EPOCH,
    effectiveTo: GEMINI_3_8_FLASH_2027_REPRICE,
    inputUsdPer1m: 0.75,
    cachedInputUsdPer1m: null,
    outputUsdPer1m: 3.75,
  },
  {
    model: GENERATION_MODEL, // "gemini-3.8-flash" — price change effective 2027-01-01
    effectiveFrom: GEMINI_3_8_FLASH_2027_REPRICE,
    effectiveTo: null,
    inputUsdPer1m: 1.5,
    cachedInputUsdPer1m: 0.15,
    outputUsdPer1m: 7.5,
  },
  {
    model: FALLBACK_GENERATION_MODEL, // "gemini-3.5-flash-lite"
    effectiveFrom: EPOCH,
    effectiveTo: null,
    inputUsdPer1m: 0.3,
    cachedInputUsdPer1m: null,
    outputUsdPer1m: 2.5,
  },
  {
    model: EMBEDDING_MODEL, // "gemini-embedding-001" — input-only pricing
    effectiveFrom: EPOCH,
    effectiveTo: null,
    inputUsdPer1m: 0.15,
    cachedInputUsdPer1m: null,
    outputUsdPer1m: 0,
  },
];

/**
 * Picks the price row in effect for `model` at `at`. When several rows
 * match (shouldn't happen for well-formed data) the one with the latest
 * `effectiveFrom` wins, so a newer dated price takes priority.
 */
export function findModelPrice(
  rows: readonly ModelPriceRow[],
  model: string,
  at: Date,
): ModelPriceRow | undefined {
  const candidates = rows.filter(
    (row) =>
      row.model === model &&
      row.effectiveFrom.getTime() <= at.getTime() &&
      (row.effectiveTo === null || at.getTime() < row.effectiveTo.getTime()),
  );
  if (candidates.length === 0) return undefined;
  return candidates.reduce((latest, row) =>
    row.effectiveFrom.getTime() > latest.effectiveFrom.getTime() ? row : latest,
  );
}

export interface CostInput {
  model: string;
  operation: "generate" | "embed";
  inputTokens?: number | null;
  cachedInputTokens?: number | null;
  outputTokens?: number | null;
}

/**
 * Cost in micro-USD (1 USD = 1,000,000 micro-USD). Since prices are quoted
 * per 1,000,000 tokens, `tokens * usdPer1m` already equals the micro-USD
 * cost for those tokens — no extra scaling needed.
 *
 * Returns `undefined` when no price row covers `model` at `at` (unpriced /
 * unknown model) so callers can fall back to a safe default and log it.
 */
export function computeCostMicroUsd(
  input: CostInput,
  rows: readonly ModelPriceRow[] = SEED_MODEL_PRICES,
  at: Date = new Date(),
): number | undefined {
  const price = findModelPrice(rows, input.model, at);
  if (!price) return undefined;

  const cachedInput = Math.max(0, input.cachedInputTokens ?? 0);
  const totalInput = Math.max(0, input.inputTokens ?? 0);
  const nonCachedInput = Math.max(0, totalInput - cachedInput);
  const output = Math.max(0, input.outputTokens ?? 0);
  const cachedInputRate = price.cachedInputUsdPer1m ?? price.inputUsdPer1m;

  const microUsd =
    nonCachedInput * price.inputUsdPer1m +
    cachedInput * cachedInputRate +
    output * price.outputUsdPer1m;

  return Math.round(microUsd);
}

/**
 * 1 credit = $0.001 of model cost (`MICRO_USD_PER_CREDIT` micro-USD).
 * Generation calls round up with a 1-credit minimum (so a priced call
 * never shows as free). Embedding calls round to the nearest credit with
 * no minimum — they're cheap enough that most should cost 0 credits.
 * `costMicroUsd === undefined` (unpriced model) still charges the
 * generation minimum, so an unpriced/new model can't be used for free;
 * embeddings default to 0 in that case since they're best-effort already.
 */
export function creditsForCost(
  costMicroUsd: number | undefined,
  operation: "generate" | "embed",
): number {
  if (operation === "embed") {
    if (costMicroUsd === undefined) return 0;
    return Math.max(0, Math.round(costMicroUsd / MICRO_USD_PER_CREDIT));
  }
  if (costMicroUsd === undefined) return 1;
  return Math.max(1, Math.ceil(costMicroUsd / MICRO_USD_PER_CREDIT));
}
