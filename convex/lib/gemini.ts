import {
  GoogleGenerativeAI,
  GoogleGenerativeAIFetchError,
  GoogleGenerativeAIRequestInputError,
  GoogleGenerativeAIResponseError,
  Part,
} from "@google/generative-ai";

// This is a public portfolio demo running on a free-tier Gemini API key,
// which is frequently rate limited / over capacity. All generation and
// embedding calls are funneled through the retry + fallback helpers below
// so a transient `503 high demand`, `429` or `500` doesn't surface as a
// hard failure to the user.

const apiKey = process.env.GEMINI_API_KEY as string;
const genAI = new GoogleGenerativeAI(apiKey);

// gemini-1.5-flash was retired by Google; gemini-3.8-flash is the current
// GA Flash model (see PR description for the model ids verified against
// Google's docs).
export const GENERATION_MODEL = "gemini-3.8-flash";

// Lighter GA Flash model used only when `GENERATION_MODEL` keeps failing
// with a transient/availability error. It is a separate, currently
// available model (own capacity pool), so it gives generation requests a
// second chance instead of failing outright. Verified against Google's
// docs as of December 2026 (see PR description).
export const FALLBACK_GENERATION_MODEL = "gemini-3.5-flash-lite";

// embedding-001 was retired by Google; gemini-embedding-001 is the current
// replacement. It defaults to 3072-dimensional output, but supports
// `outputDimensionality` to match this app's existing 1536-dimension
// Convex vector indexes (see convex/schema.ts). There is no fallback model
// for embeddings: switching models would change the embedding space and
// break cosine-similarity search against already-stored vectors.
export const EMBEDDING_MODEL = "gemini-embedding-001";
export const EMBEDDING_DIMENSIONS = 1536;

// Keep retries few and short: this is a demo app, not a batch job, and the
// combined primary + fallback attempts should stay well under ~15s so the
// request doesn't just trade a fast error for a slow one.
const MAX_ATTEMPTS_PER_MODEL = 3;
const BASE_DELAY_MS = 300;
const MAX_DELAY_MS = 2000;
const REQUEST_TIMEOUT_MS = 10_000;

const RETRYABLE_STATUS_CODES = new Set([429, 500, 502, 503, 504]);

function isRetryableError(error: unknown): boolean {
  if (error instanceof GoogleGenerativeAIRequestInputError) {
    // Malformed request on our end; retrying won't change the outcome.
    return false;
  }
  if (error instanceof GoogleGenerativeAIResponseError) {
    // E.g. a safety block or missing candidates; not an availability issue.
    return false;
  }
  if (error instanceof GoogleGenerativeAIFetchError) {
    return (
      typeof error.status === "number" && RETRYABLE_STATUS_CODES.has(error.status)
    );
  }
  // Anything else (network failures, DNS errors, aborted/timed-out
  // requests, etc.) is treated as transient.
  return true;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Exponential backoff with jitter, bounded to a handful of short retries. */
async function withRetry<T>(operation: () => Promise<T>, label: string): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt < MAX_ATTEMPTS_PER_MODEL; attempt++) {
    try {
      return await operation();
    } catch (error) {
      lastError = error;
      const isLastAttempt = attempt === MAX_ATTEMPTS_PER_MODEL - 1;

      if (isLastAttempt || !isRetryableError(error)) {
        throw error;
      }

      const exponential = Math.min(BASE_DELAY_MS * 2 ** attempt, MAX_DELAY_MS);
      const delay = exponential / 2 + Math.random() * (exponential / 2);

      console.warn(
        `${label} failed on attempt ${attempt + 1}/${MAX_ATTEMPTS_PER_MODEL}, retrying in ${Math.round(
          delay
        )}ms:`,
        error
      );
      await sleep(delay);
    }
  }

  // Unreachable, but keeps TypeScript happy about always returning/throwing.
  throw lastError;
}

function generateOnModel(
  modelName: string,
  parts: Array<string | Part>
): Promise<string> {
  return withRetry(async () => {
    const model = genAI.getGenerativeModel(
      { model: modelName },
      { timeout: REQUEST_TIMEOUT_MS }
    );
    const result = await model.generateContent(parts);
    return result.response.text();
  }, `Gemini generateContent (${modelName})`);
}

/**
 * Generates content with `GENERATION_MODEL`, retrying transient errors with
 * backoff, then falling back to `FALLBACK_GENERATION_MODEL` (with its own
 * retry budget) if the primary model keeps failing for a transient reason.
 */
export async function generateContentWithFallback(
  parts: Array<string | Part>
): Promise<string> {
  try {
    return await generateOnModel(GENERATION_MODEL, parts);
  } catch (error) {
    if (!isRetryableError(error)) {
      throw error;
    }

    console.warn(
      `Gemini model "${GENERATION_MODEL}" unavailable after retries, falling back to "${FALLBACK_GENERATION_MODEL}"`,
      error
    );
    return await generateOnModel(FALLBACK_GENERATION_MODEL, parts);
  }
}

/**
 * Embeds `searchText` with `EMBEDDING_MODEL`, retrying transient errors with
 * backoff. No model fallback: changing embedding models would change the
 * vector space and break cosine-similarity search against already-stored
 * 1536-dimension embeddings.
 */
export async function embedContentWithRetry(searchText: string): Promise<number[]> {
  if (!apiKey) {
    throw new Error("Gemini API Key is not defined");
  }

  const embedding = await withRetry(async () => {
    const model = genAI.getGenerativeModel(
      { model: EMBEDDING_MODEL },
      { timeout: REQUEST_TIMEOUT_MS }
    );
    const embedContentRequest = {
      content: { role: "user", parts: [{ text: searchText }] },
      outputDimensionality: EMBEDDING_DIMENSIONS,
    };
    const result = await model.embedContent(embedContentRequest);
    return result.embedding.values;
  }, "Gemini embedContent");

  // Unlike the default 3072-dim output, gemini-embedding-001 does not
  // auto-normalize truncated output dimensions, so it must be done here
  // for cosine-similarity vector search to behave correctly.
  // https://ai.google.dev/gemini-api/docs/embeddings
  const norm = Math.sqrt(embedding.reduce((sum, value) => sum + value * value, 0));
  const normalizedValues = norm === 0 ? embedding : embedding.map((value) => value / norm);

  console.log(`Embedding of ${searchText}: , ${normalizedValues.length} dimensions`);

  return normalizedValues;
}
