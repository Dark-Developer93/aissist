import { neonConfig, Pool as NeonPool } from "@neondatabase/serverless";
import { drizzle as drizzleNeon } from "drizzle-orm/neon-serverless";
import { drizzle as drizzleNode } from "drizzle-orm/node-postgres";
import { Pool as PgPool } from "pg";
import ws from "ws";

import * as schema from "./schema";

export type AppDb =
  | ReturnType<typeof drizzleNeon<typeof schema>>
  | ReturnType<typeof drizzleNode<typeof schema>>;

let cached: AppDb | null = null;

function isNeonConnectionString(url: string): boolean {
  return /neon\.tech|neon\.build|@ep-/i.test(url);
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

/** Lazy singleton for the app. Throws if DATABASE_URL is missing. */
export function getDb(): AppDb {
  if (cached) return cached;
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set");
  }
  cached = createDb(url);
  return cached;
}

/** Test helper: swap or clear the singleton. */
export function setDbForTests(db: AppDb | null): void {
  cached = db;
}
