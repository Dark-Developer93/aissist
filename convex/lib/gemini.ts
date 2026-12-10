import { ApiError, GoogleGenAI, type PartUnion } from "@google/genai";

// This is a public portfolio demo running on a free-tier Gemini API key,
// which is frequently rate limited / over capacity. All generation and
// embedding calls are funneled through the retry + fallback helpers below
// so a transient `503 high demand`, `429` or `500` doesn't surface as a
// hard failure to the user.
//
// Uses the Google Gen AI SDK (`@google/genai`), which replaces the
// deprecated `@google/generative-ai` package. Convex bundles this file for
// its default (V8 isolate) runtime with the "browser" export condition, so
// it resolves to the SDK's fetch-based web build; no "use node" needed.

// gemini-1.5-flash was retired by Google; gemini-3.8-flash is the current
// GA Flash model (see PR description for the model ids verified against
// Google's docs).
export const GENERATION_MODEL = "gemini-3.8-flash";

// Lighter GA Flash model used only when `GENERATION_MODEL` keeps failing
// with a transient/availability error. It is a separate, currently
// available model (own capacity pool), so it gives generation requests a
// second chance instead of failing outright.
export const FALLBACK_GENERATION_MODEL = "gemini-3.5-flash-lite";

// gemini-embedding-001 defaults to 3072-dimensional output, but supports
// `outputDimensionality` to match this app's 1536-dimension Convex vector
// indexes (see convex/schema.ts). There is no fallback model for
// embeddings: switching models would change the embedding space and break
// cosine-similarity search against already-stored vectors.
export const EMBEDDING_MODEL = "gemini-embedding-001";
export const EMBEDDING_DIMENSIONS = 1536;

// Keep retries few and short: the combined primary + fallback attempts
// should stay well under ~15s so a request doesn't just trade a fast error
// for a slow one.
const MAX_ATTEMPTS_PER_MODEL = 3;
const BASE_DELAY_MS = 300;
const MAX_DELAY_MS = 2000;
const REQUEST_TIMEOUT_MS = 10_000;

const RETRYABLE_STATUS_CODES = new Set([408, 429, 500, 502, 503, 504]);

/**
 * Raised when Gemini answers successfully but the payload is unusable (no
 * text, e.g. a safety block, or an embedding of the wrong size). Not an
 * availability problem, so it is never retried.
 */
export class GeminiResponseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GeminiResponseError";
  }
}

let client: GoogleGenAI | undefined;

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not set on the Convex deployment");
  }
  if (!client) {
    // The SDK's own retry loop is left off (no `retryOptions`) so retries
    // are handled once, by `withRetry` below.
    client = new GoogleGenAI({
      apiKey,
      httpOptions: { timeout: REQUEST_TIMEOUT_MS },
    });
  }
  return client;
}

export function isRetryableError(error: unknown): boolean {
  if (error instanceof ApiError) {
    // 4xx (bad request, invalid key, ...) won't change on retry.
    return RETRYABLE_STATUS_CODES.has(error.status);
  }
  if (error instanceof GeminiResponseError) {
    return false;
  }
  // Anything else (network failures, DNS errors, aborted/timed-out
  // requests, etc.) is treated as transient.
  return true;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function describeError(error: unknown): string {
  if (error instanceof ApiError) {
    return `${error.status} ${error.message}`;
  }
  return error instanceof Error ? error.message : String(error);
}

/** Exponential backoff with jitter, bounded to a handful of short retries. */
async function withRetry<T>(
  operation: () => Promise<T>,
  label: string,
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt < MAX_ATTEMPTS_PER_MODEL; attempt += 1) {
    try {
      // eslint-disable-next-line no-await-in-loop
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
        `${label} failed on attempt ${attempt + 1}/${MAX_ATTEMPTS_PER_MODEL}, retrying in ${Math.round(delay)}ms: ${describeError(error)}`,
      );
      // eslint-disable-next-line no-await-in-loop
      await sleep(delay);
    }
  }

  // Unreachable, but keeps TypeScript happy about always returning/throwing.
  throw lastError;
}

function generateOnModel(
  modelName: string,
  parts: PartUnion[],
): Promise<string> {
  return withRetry(async () => {
    const response = await getClient().models.generateContent({
      model: modelName,
      contents: parts,
    });
    const { text } = response;
    if (!text) {
      throw new GeminiResponseError(
        `Gemini model "${modelName}" returned an empty response`,
      );
    }
    return text;
  }, `Gemini generateContent (${modelName})`);
}

/**
 * Generates content with `GENERATION_MODEL`, retrying transient errors with
 * backoff, then falling back to `FALLBACK_GENERATION_MODEL` (with its own
 * retry budget) if the primary model keeps failing for a transient reason.
 */
export async function generateContentWithFallback(
  parts: PartUnion[],
): Promise<string> {
  try {
    return await generateOnModel(GENERATION_MODEL, parts);
  } catch (error) {
    if (!isRetryableError(error)) {
      throw error;
    }

    console.warn(
      `Gemini model "${GENERATION_MODEL}" unavailable after retries, falling back to "${FALLBACK_GENERATION_MODEL}": ${describeError(error)}`,
    );
    return generateOnModel(FALLBACK_GENERATION_MODEL, parts);
  }
}

/** L2-normalizes a vector (returns it unchanged if it is all zeros). */
export function normalizeVector(values: number[]): number[] {
  const norm = Math.sqrt(values.reduce((sum, value) => sum + value * value, 0));
  return norm === 0 ? values : values.map((value) => value / norm);
}

/**
 * True when `embedding` can be used by the 1536-dimension vector indexes:
 * the right length, only finite numbers, and unit length (embeddings are
 * stored normalized so cosine similarity behaves).
 */
export function isValidEmbedding(embedding: unknown): embedding is number[] {
  if (!Array.isArray(embedding) || embedding.length !== EMBEDDING_DIMENSIONS) {
    return false;
  }
  let sumOfSquares = 0;
  for (const value of embedding) {
    if (typeof value !== "number" || !Number.isFinite(value)) {
      return false;
    }
    sumOfSquares += value * value;
  }
  return Math.abs(Math.sqrt(sumOfSquares) - 1) < 1e-3;
}

/**
 * Embeds `text` with `EMBEDDING_MODEL` at `EMBEDDING_DIMENSIONS`, retrying
 * transient errors with backoff. No model fallback: changing embedding
 * models would change the vector space and break cosine-similarity search
 * against already-stored embeddings.
 */
export async function embedContentWithRetry(text: string): Promise<number[]> {
  const values = await withRetry(async () => {
    const response = await getClient().models.embedContent({
      model: EMBEDDING_MODEL,
      contents: text,
      config: { outputDimensionality: EMBEDDING_DIMENSIONS },
    });
    const embedding = response.embeddings?.[0]?.values;
    if (!embedding || embedding.length !== EMBEDDING_DIMENSIONS) {
      throw new GeminiResponseError(
        `Gemini returned an embedding with ${embedding?.length ?? 0} dimensions, expected ${EMBEDDING_DIMENSIONS}`,
      );
    }
    return embedding;
  }, "Gemini embedContent");

  // Unlike the default 3072-dim output, gemini-embedding-001 does not
  // auto-normalize truncated output dimensions, so it must be done here
  // for cosine-similarity vector search to behave correctly.
  // https://ai.google.dev/gemini-api/docs/embeddings
  return normalizeVector(values);
}
