import {
  ApiError,
  GoogleGenAI,
  type ContentListUnion,
  type GenerateContentConfig,
  type GenerateContentResponse,
  type PartUnion,
} from "@google/genai";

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

// gemini-1.5-flash was retired; gemini-2.0-flash is unavailable on the free
// Google tier (0 RPD). Do not call either live. gemini-3.8-flash is the
// primary GA Flash model (scarce free-tier RPD — reserved for admins/paid
// when GEMINI_FREE_TIER=true).
export const GENERATION_MODEL = "gemini-3.8-flash";

// Lighter GA Flash model: (1) Free-plan generations when GEMINI_FREE_TIER
// is on, and (2) transient fallback when primary flash keeps failing.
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

/**
 * What happened during one logical Gemini call (all retries and the
 * fallback included). Used for the AI activity log; never contains prompt
 * or response contents.
 */
export interface GeminiCallMeta {
  /** The model that produced the result (or the last one tried). */
  model: string;
  /** Requests actually sent, across both models. 1 means no retries. */
  attempts: number;
  fallbackUsed: boolean;
  inputTokens?: number;
  outputTokens?: number;
}

/**
 * Thrown when a call finally fails. Wraps the last underlying error and
 * carries the same metadata a successful call returns, so failures can be
 * logged with the attempts and fallback they went through.
 */
export class GeminiCallError extends Error {
  readonly meta: GeminiCallMeta;

  readonly original: unknown;

  constructor(original: unknown, meta: GeminiCallMeta) {
    super(describeError(original));
    this.name = "GeminiCallError";
    this.original = original;
    this.meta = meta;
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

function unwrap(error: unknown): unknown {
  return error instanceof GeminiCallError ? error.original : error;
}

/** HTTP status of a Gemini API error, if there is one. */
export function geminiStatusOf(error: unknown): number | undefined {
  const inner = unwrap(error);
  return inner instanceof ApiError ? inner.status : undefined;
}

/** True when Gemini refused the call because a quota / rate limit was hit. */
export function isRateLimitError(error: unknown): boolean {
  return geminiStatusOf(error) === 429;
}

export function isRetryableError(error: unknown): boolean {
  const inner = unwrap(error);
  if (inner instanceof ApiError) {
    // 4xx (bad request, invalid key, ...) won't change on retry.
    return RETRYABLE_STATUS_CODES.has(inner.status);
  }
  if (inner instanceof GeminiResponseError) {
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

interface AttemptCounter {
  attempts: number;
}

/** Exponential backoff with jitter, bounded to a handful of short retries. */
async function withRetry<T>(
  operation: () => Promise<T>,
  label: string,
  counter: AttemptCounter,
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt < MAX_ATTEMPTS_PER_MODEL; attempt += 1) {
    try {
      // eslint-disable-next-line no-param-reassign
      counter.attempts += 1;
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

type BaseMeta = Pick<GeminiCallMeta, "model" | "attempts" | "fallbackUsed">;

export type RunWithFallbackOptions = {
  /**
   * Model tried first. Defaults to `GENERATION_MODEL`. Free-tier Free users
   * pass `FALLBACK_GENERATION_MODEL` so the scarce flash RPD is preserved.
   */
  preferredModel?: string;
  /**
   * When true (default only if preferred is the primary flash model),
   * transient failures fall back to flash-lite. Free users on flash-lite
   * do not fall back to flash (would burn the 20 RPD pool).
   */
  allowFallback?: boolean;
};

/**
 * Runs `operation` on the preferred model, retrying transient errors with
 * backoff, then optionally on `FALLBACK_GENERATION_MODEL` if the primary
 * keeps failing. Failures are rethrown as `GeminiCallError`.
 */
async function runWithFallback<T>(
  operation: (model: string) => Promise<T>,
  label: string,
  options: RunWithFallbackOptions = {},
): Promise<{ value: T; meta: BaseMeta }> {
  const primary = options.preferredModel ?? GENERATION_MODEL;
  const allowFallback = options.allowFallback ?? primary === GENERATION_MODEL;
  const counter: AttemptCounter = { attempts: 0 };
  try {
    const value = await withRetry(
      () => operation(primary),
      `${label} (${primary})`,
      counter,
    );
    return {
      value,
      meta: {
        model: primary,
        attempts: counter.attempts,
        fallbackUsed: false,
      },
    };
  } catch (error) {
    if (!allowFallback || !isRetryableError(error)) {
      throw new GeminiCallError(error, {
        model: primary,
        attempts: counter.attempts,
        fallbackUsed: false,
      });
    }
    if (primary === FALLBACK_GENERATION_MODEL) {
      throw new GeminiCallError(error, {
        model: primary,
        attempts: counter.attempts,
        fallbackUsed: false,
      });
    }
    console.warn(
      `Gemini model "${primary}" unavailable after retries, falling back to "${FALLBACK_GENERATION_MODEL}": ${describeError(error)}`,
    );
  }

  try {
    const value = await withRetry(
      () => operation(FALLBACK_GENERATION_MODEL),
      `${label} (${FALLBACK_GENERATION_MODEL})`,
      counter,
    );
    return {
      value,
      meta: {
        model: FALLBACK_GENERATION_MODEL,
        attempts: counter.attempts,
        fallbackUsed: true,
      },
    };
  } catch (error) {
    throw new GeminiCallError(error, {
      model: FALLBACK_GENERATION_MODEL,
      attempts: counter.attempts,
      fallbackUsed: true,
    });
  }
}

/** Token counts from a response's usage metadata, when Gemini sends them. */
export function usageOf(
  response: Pick<GenerateContentResponse, "usageMetadata"> | undefined,
): Pick<GeminiCallMeta, "inputTokens" | "outputTokens"> {
  const usage = response?.usageMetadata;
  return {
    inputTokens: usage?.promptTokenCount,
    outputTokens: usage?.candidatesTokenCount,
  };
}

export interface GenerateRequest {
  contents: ContentListUnion;
  config?: GenerateContentConfig;
}

/**
 * One non-streaming generation with retry + fallback. Throws
 * `GeminiResponseError` (wrapped) when the model returns no text.
 */
export async function generateTextWithFallback(
  request: GenerateRequest,
  options: RunWithFallbackOptions = {},
): Promise<{ text: string; meta: GeminiCallMeta }> {
  const { value, meta } = await runWithFallback(
    async (model) => {
      const response = await getClient().models.generateContent({
        ...request,
        model,
      });
      if (!response.text) {
        throw new GeminiResponseError(
          `Gemini model "${model}" returned an empty response`,
        );
      }
      return response;
    },
    "Gemini generateContent",
    options,
  );
  return {
    text: value.text ?? "",
    meta: { ...meta, ...usageOf(value) },
  };
}

/**
 * Generates content with `GENERATION_MODEL`, retrying transient errors with
 * backoff, then falling back to `FALLBACK_GENERATION_MODEL` (with its own
 * retry budget) if the primary model keeps failing for a transient reason.
 */
export async function generateContentWithFallback(
  parts: PartUnion[],
): Promise<string> {
  const { text } = await generateTextWithFallback({ contents: parts });
  return text;
}

/**
 * Streams a generation. Retry and fallback cover opening the stream and
 * receiving the first chunk; once text has been sent to the user a failure
 * is surfaced instead of silently restarting the answer on another model.
 */
export async function streamWithFallback(
  request: GenerateRequest,
  options: RunWithFallbackOptions = {},
): Promise<{
  chunks: AsyncGenerator<GenerateContentResponse>;
  meta: BaseMeta;
}> {
  const { value, meta } = await runWithFallback(
    async (model) => {
      const stream = await getClient().models.generateContentStream({
        ...request,
        model,
      });
      const first = await stream.next();
      return { stream, first };
    },
    "Gemini generateContentStream",
    options,
  );

  async function* chunks(): AsyncGenerator<GenerateContentResponse> {
    if (!value.first.done) {
      yield value.first.value;
    }
    yield* value.stream;
  }

  return { chunks: chunks(), meta };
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
 * transient errors with backoff, and reports what it took. No model
 * fallback: changing embedding models would change the vector space and
 * break cosine-similarity search against already-stored embeddings.
 */
export async function embedWithMeta(
  text: string,
): Promise<{ values: number[]; meta: GeminiCallMeta }> {
  const counter: AttemptCounter = { attempts: 0 };
  try {
    const { embedding, tokenCount } = await withRetry(
      async () => {
        const response = await getClient().models.embedContent({
          model: EMBEDDING_MODEL,
          contents: text,
          config: { outputDimensionality: EMBEDDING_DIMENSIONS },
        });
        const values = response.embeddings?.[0]?.values;
        if (!values || values.length !== EMBEDDING_DIMENSIONS) {
          throw new GeminiResponseError(
            `Gemini returned an embedding with ${values?.length ?? 0} dimensions, expected ${EMBEDDING_DIMENSIONS}`,
          );
        }
        return {
          embedding: values,
          tokenCount: response.embeddings?.[0]?.statistics?.tokenCount,
        };
      },
      "Gemini embedContent",
      counter,
    );
    // Unlike the default 3072-dim output, gemini-embedding-001 does not
    // auto-normalize truncated output dimensions, so it must be done here
    // for cosine-similarity vector search to behave correctly.
    // https://ai.google.dev/gemini-api/docs/embeddings
    return {
      values: normalizeVector(embedding),
      meta: {
        model: EMBEDDING_MODEL,
        attempts: counter.attempts,
        fallbackUsed: false,
        // Embeddings have no output tokens; `inputTokens` drives Phase 4
        // cost tracking (see lib/ai/pricing.ts).
        inputTokens: tokenCount,
      },
    };
  } catch (error) {
    throw new GeminiCallError(error, {
      model: EMBEDDING_MODEL,
      attempts: counter.attempts,
      fallbackUsed: false,
    });
  }
}

/** `embedWithMeta` without the metadata. */
export async function embedContentWithRetry(text: string): Promise<number[]> {
  const { values } = await embedWithMeta(text);
  return values;
}
