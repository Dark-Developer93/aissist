import { neonConfig, Pool as NeonPool } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-serverless";
import { drizzle as drizzleNode } from "drizzle-orm/node-postgres";
import { Pool as PgPool } from "pg";
import ws from "ws";

import * as schema from "./schema";

export type AppDb =
  | ReturnType<typeof drizzleNeon<typeof schema>>
  | ReturnType<typeof drizzleNode<typeof schema>>;

/** Used only so `next build` can import auth routes before Neon is provisioned. */
const BUILD_PLACEHOLDER_URL =
  "postgresql://build:build@127.0.0.1:5432/build_placeholder";

let cached: AppDb | null = null;
let usedPlaceholder = false;

function isNeonConnectionString(url: string): boolean {
  return /neon\.tech|neon\.build|@ep-/i.test(url);
}

export function isBuildTime(): boolean {
  return process.env.NEXT_PHASE === "phase-production-build";
}

export function hasDatabaseUrl(): boolean {
  return Boolean(process.env.DATABASE_URL || process.env.DATABASE_URL_UNPOOLED);
}

/**
 * Shared Drizzle client. Uses `@neondatabase/serverless` for Neon URLs and
 * `pg` for local Postgres (tests / docker / apt installs).
 */
export function createDb(connectionString: string): AppDb {
  if (isNeonConnectionString(connectionString)) {
    neonConfig.webSocketConstructor = ws;
    const pool = new NeonPool({ connectionString });
    return drizzleNeon({ client: pool, schema });
  }
  const pool = new PgPool({ connectionString });
  return drizzleNode({ client: pool, schema });
}

/**
 * Lazy singleton for the app. During `next build` (before Neon exists), a
 * local placeholder URL is used so route modules can load without querying.
 *
 * The placeholder must never serve production traffic: call
 * `assertRuntimeDatabase()` from request handlers before querying.
 */
export function getDb(): AppDb {
  if (cached) {
    if (usedPlaceholder && !isBuildTime()) {
      throw new Error(
        "DATABASE_URL is not set (refusing build-time placeholder at runtime)",
      );
    }
    return cached;
  }
  const url = process.env.DATABASE_URL || process.env.DATABASE_URL_UNPOOLED;
  if (!url) {
    if (isBuildTime()) {
      usedPlaceholder = true;
      cached = createDb(BUILD_PLACEHOLDER_URL);
      return cached;
    }
    throw new Error("DATABASE_URL is not set");
  }
  usedPlaceholder = false;
  cached = createDb(url);
  return cached;
}

/**
 * Call at the start of every request-time DB path. Fails loudly if the
 * build placeholder would be used, or if DATABASE_URL is missing.
 */
export function assertRuntimeDatabase(): void {
  if (isBuildTime()) {
    return;
  }
  if (!hasDatabaseUrl()) {
    throw new Error("DATABASE_URL is not set");
  }
  if (usedPlaceholder) {
    throw new Error(
      "DATABASE_URL is not set (refusing build-time placeholder at runtime)",
    );
  }
}

export function isUsingPlaceholderDb(): boolean {
  return usedPlaceholder;
}

/** Test helper: swap or clear the singleton. */
export function setDbForTests(db: AppDb | null): void {
  cached = db;
  usedPlaceholder = false;
}
