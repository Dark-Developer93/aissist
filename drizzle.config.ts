import { defineConfig } from "drizzle-kit";

/**
 * Migrations use the unpooled Neon URL when present so DDL isn't run through
 * the pooler. Locally, DATABASE_URL is fine.
 */
export default defineConfig({
  schema: "./db/schema/index.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url:
      process.env.DATABASE_URL_UNPOOLED ||
      process.env.DATABASE_URL ||
      "postgresql://aissist:aissist@127.0.0.1:5432/aissist",
  },
  strict: true,
  verbose: true,
});
