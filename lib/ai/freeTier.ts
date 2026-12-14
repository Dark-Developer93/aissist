/* eslint-disable max-classes-per-file -- paired Free-tier error types */
import {
  EMBEDDING_MODEL,
  FALLBACK_GENERATION_MODEL,
  GENERATION_MODEL,
} from "@/convex/lib/gemini";

/**
 * Free Google Gemini API tier protection.
 *
 * Production still shares one Google project (FREE tier). Limits are
 * per-project: requests/day (RPD, resets at midnight Pacific),
 * requests/minute (RPM), and tokens/minute (TPM). Defaults match Google
 * AI Studio for this project; override via GEMINI_RPD_* / GEMINI_RPM_* /
 * GEMINI_TPM_* env vars.
 *
 * Convex preview path does not enforce these guards (safe no-op).
 */

export const PACIFIC_TZ = "America/Los_Angeles";

type EnvMap = Record<string, string | undefined>;

/** Env master switch. Default true while production is on the free Gemini tier. */
export function isGeminiFreeTierEnabled(env: EnvMap = process.env): boolean {
  const raw = env.GEMINI_FREE_TIER;
  if (raw === undefined || raw === "") return true;
  return !["0", "false", "no", "off"].includes(raw.trim().toLowerCase());
}

/**
 * Project RPD / RPM / TPM per model from AI Studio (overridable via env).
 * `gemini-2.0-flash` / `gemini-1.5-flash` are unavailable on free tier (0 RPD)
 * and must not be called live.
 */
export type FreeTierModelLimits = {
  /** Project requests-per-day (Pacific). */
  rpd: number;
  /** Project requests-per-minute. */
  rpm: number;
  /** Project tokens-per-minute. */
  tpm: number;
};

const AI_STUDIO_LIMITS: Record<string, FreeTierModelLimits> = {
  // AI Studio: gemini-3.8-flash — 5 RPM, 250K TPM, 20 RPD
  [GENERATION_MODEL]: { rpd: 20, rpm: 5, tpm: 250_000 },
  // AI Studio: gemini-3.5-flash-lite — 15 RPM, 250K TPM, 500 RPD
  [FALLBACK_GENERATION_MODEL]: { rpd: 500, rpm: 15, tpm: 250_000 },
  // AI Studio: gemini-embedding-001 — 100 RPM, 30K TPM, 1,000 RPD
  [EMBEDDING_MODEL]: { rpd: 1000, rpm: 100, tpm: 30_000 },
};

const ENV_KEYS: Record<string, { rpd: string; rpm: string; tpm: string }> = {
  [GENERATION_MODEL]: {
    rpd: "GEMINI_RPD_FLASH",
    rpm: "GEMINI_RPM_FLASH",
    tpm: "GEMINI_TPM_FLASH",
  },
  [FALLBACK_GENERATION_MODEL]: {
    rpd: "GEMINI_RPD_FLASH_LITE",
    rpm: "GEMINI_RPM_FLASH_LITE",
    tpm: "GEMINI_TPM_FLASH_LITE",
  },
  [EMBEDDING_MODEL]: {
    rpd: "GEMINI_RPD_EMBEDDING",
    rpm: "GEMINI_RPM_EMBEDDING",
    tpm: "GEMINI_TPM_EMBEDDING",
  },
};

function parsePositiveInt(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === "") return fallback;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function parseUnitInterval(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw.trim() === "") return fallback;
  const n = Number.parseFloat(raw);
  return Number.isFinite(n) && n > 0 && n <= 1 ? n : fallback;
}

/** Models the app actually calls (live Gemini IDs). */
export function freeTierTrackedModels(): string[] {
  return Object.keys(AI_STUDIO_LIMITS);
}

export function getModelFreeTierLimits(
  model: string,
  env: EnvMap = process.env,
): FreeTierModelLimits {
  const defaults = AI_STUDIO_LIMITS[model] ?? {
    // Unknown / unavailable model: block aggressively
    rpd: 1,
    rpm: 1,
    tpm: 1_000,
  };
  const keys = ENV_KEYS[model];
  if (!keys) return defaults;
  return {
    rpd: parsePositiveInt(env[keys.rpd], defaults.rpd),
    rpm: parsePositiveInt(env[keys.rpm], defaults.rpm),
    tpm: parsePositiveInt(env[keys.tpm], defaults.tpm),
  };
}

export function freeUserDailyShare(env: EnvMap = process.env): number {
  return parseUnitInterval(env.FREE_USER_DAILY_SHARE, 0.05);
}

/** Stop non-reserved traffic at this fraction of project RPD (default 90%). */
export function globalRpdGuardRatio(env: EnvMap = process.env): number {
  return parseUnitInterval(env.GEMINI_RPD_GUARD_RATIO, 0.9);
}

/** App-wide per-minute ceiling as a fraction of project RPM/TPM (default 80%). */
export function globalRpmGuardRatio(env: EnvMap = process.env): number {
  return parseUnitInterval(env.GEMINI_RPM_GUARD_RATIO, 0.8);
}

export function globalTpmGuardRatio(env: EnvMap = process.env): number {
  return parseUnitInterval(env.GEMINI_TPM_GUARD_RATIO, 0.8);
}

export function perUserDailyCap(
  model: string,
  env: EnvMap = process.env,
): number {
  const { rpd } = getModelFreeTierLimits(model, env);
  return Math.max(1, Math.floor(rpd * freeUserDailyShare(env)));
}

export function globalRpdGuardLimit(
  model: string,
  env: EnvMap = process.env,
): number {
  const { rpd } = getModelFreeTierLimits(model, env);
  return Math.max(1, Math.floor(rpd * globalRpdGuardRatio(env)));
}

export function globalRpmGuardLimit(
  model: string,
  env: EnvMap = process.env,
): number {
  const { rpm } = getModelFreeTierLimits(model, env);
  return Math.max(1, Math.floor(rpm * globalRpmGuardRatio(env)));
}

export function globalTpmGuardLimit(
  model: string,
  env: EnvMap = process.env,
): number {
  const { tpm } = getModelFreeTierLimits(model, env);
  return Math.max(1, Math.floor(tpm * globalTpmGuardRatio(env)));
}

/**
 * When free-tier protection is on, Free non-admin callers generate on
 * flash-lite (500 RPD) so the scarce flash pool (20 RPD) stays for admins
 * and paid plans. Embeddings always use EMBEDDING_MODEL.
 */
export function generationModelForCaller(options: {
  plan: string | null | undefined;
  isAdmin: boolean;
  env?: EnvMap;
}): string {
  const env = options.env ?? process.env;
  if (!isGeminiFreeTierEnabled(env)) return GENERATION_MODEL;
  if (options.isAdmin) return GENERATION_MODEL;
  if (options.plan && options.plan !== "free") return GENERATION_MODEL;
  return FALLBACK_GENERATION_MODEL;
}

/**
 * Free monthly credits must not exceed what daily generation caps allow.
 * Free users generate on flash-lite: 25/day × 30 = 750 ceiling.
 */
export function freeMonthlyCreditsFromDailyCaps(
  env: EnvMap = process.env,
): number {
  return perUserDailyCap(FALLBACK_GENERATION_MODEL, env) * 30;
}

type PacificParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
};

function pacificParts(now: Date): PacificParts {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone: PACIFIC_TZ,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const map: Record<string, string> = {};
  dtf.formatToParts(now).forEach((part) => {
    if (part.type !== "literal") map[part.type] = part.value;
  });
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(map.hour),
    minute: Number(map.minute),
    second: Number(map.second),
  };
}

/** Pacific calendar date key YYYY-MM-DD for `now`. */
export function pacificDayKey(now: Date = new Date()): string {
  const { year, month, day } = pacificParts(now);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * Offset (ms) such that `utc + offset` ≈ wall-clock in `timeZone` at `utc`
 * (positive when the zone is behind UTC, e.g. Pacific).
 */
function zoneOffsetMs(timeZone: string, utc: Date): number {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  const map: Record<string, string> = {};
  dtf.formatToParts(utc).forEach((part) => {
    if (part.type !== "literal") map[part.type] = part.value;
  });
  const asIfUtc = Date.UTC(
    Number(map.year),
    Number(map.month) - 1,
    Number(map.day),
    Number(map.hour),
    Number(map.minute),
    Number(map.second),
  );
  return asIfUtc - utc.getTime();
}

/**
 * Instant of midnight Pacific for the Pacific calendar day containing `now`.
 * Google free-tier RPD resets at this boundary.
 */
export function pacificDayStart(now: Date = new Date()): Date {
  const parts = pacificParts(now);
  let guess = new Date(
    Date.UTC(parts.year, parts.month - 1, parts.day, 0, 0, 0, 0),
  );
  guess = new Date(guess.getTime() - zoneOffsetMs(PACIFIC_TZ, guess));
  if (pacificDayKey(guess) !== pacificDayKey(now)) {
    guess = new Date(guess.getTime() + 60 * 60 * 1000);
    const retry = pacificParts(guess);
    guess = new Date(
      Date.UTC(retry.year, retry.month - 1, retry.day, 0, 0, 0, 0),
    );
    guess = new Date(guess.getTime() - zoneOffsetMs(PACIFIC_TZ, guess));
  }
  let start = guess.getTime();
  const day = pacificDayKey(now);
  while (pacificDayKey(new Date(start - 1)) === day) {
    start -= 1;
  }
  while (pacificDayKey(new Date(start)) !== day) {
    start += 1;
  }
  return new Date(start);
}

/** Next Pacific midnight after the Pacific day containing `now`. */
export function nextPacificMidnight(now: Date = new Date()): Date {
  const start = pacificDayStart(now);
  return pacificDayStart(new Date(start.getTime() + 25 * 60 * 60 * 1000));
}

export function formatLocalResetTime(resetsAt: Date): string {
  return resetsAt.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

/** Per-user Free daily cap exhausted (admins bypass this only). */
export class DailyFreeLimitError extends Error {
  readonly resetsAt: Date;

  readonly used: number;

  readonly limit: number;

  readonly model: string;

  constructor(options: {
    model: string;
    used: number;
    limit: number;
    resetsAt: Date;
  }) {
    super(
      `Daily free AI limit reached, resets at ${formatLocalResetTime(options.resetsAt)}`,
    );
    this.name = "DailyFreeLimitError";
    this.model = options.model;
    this.used = options.used;
    this.limit = options.limit;
    this.resetsAt = options.resetsAt;
  }
}

/** App-wide RPD / RPM / TPM guard. */
export class FreeTierBusyError extends Error {
  readonly retryAfterSeconds: number;

  readonly reason: "rpd" | "rpm" | "tpm";

  readonly model: string;

  constructor(options: {
    model: string;
    reason: "rpd" | "rpm" | "tpm";
    retryAfterSeconds?: number;
  }) {
    super("AI is busy, try again in a minute");
    this.name = "FreeTierBusyError";
    this.model = options.model;
    this.reason = options.reason;
    this.retryAfterSeconds = options.retryAfterSeconds ?? 60;
  }
}
