-- Phase 4: seed `model_prices` for every Gemini model this app calls
-- (convex/lib/gemini.ts GENERATION_MODEL / FALLBACK_GENERATION_MODEL /
-- EMBEDDING_MODEL). USD per 1,000,000 tokens; see lib/ai/pricing.ts for the
-- matching in-process fallback table and the cost math that reads these
-- rows. `effective_from` starts at the Unix epoch so every existing/future
-- `ai_calls` row is always covered by exactly one price row per model.
INSERT INTO "model_prices"
  ("id", "model", "effective_from", "effective_to", "input_usd_per_1m", "cached_input_usd_per_1m", "output_usd_per_1m")
VALUES
  ('model_price_gemini_3_8_flash_2026', 'gemini-3.8-flash', '1970-01-01T00:00:00.000Z', '2027-01-01T00:00:00.000Z', 0.75, NULL, 3.75),
  ('model_price_gemini_3_8_flash_2027', 'gemini-3.8-flash', '2027-01-01T00:00:00.000Z', NULL, 1.5, 0.15, 7.5),
  ('model_price_gemini_3_5_flash_lite', 'gemini-3.5-flash-lite', '1970-01-01T00:00:00.000Z', NULL, 0.3, NULL, 2.5),
  ('model_price_gemini_embedding_001', 'gemini-embedding-001', '1970-01-01T00:00:00.000Z', NULL, 0.15, NULL, 0)
ON CONFLICT ("id") DO NOTHING;
--> statement-breakpoint
