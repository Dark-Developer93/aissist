CREATE INDEX "ai_calls_model_idx" ON "ai_calls" USING btree ("model");--> statement-breakpoint
CREATE INDEX "ai_usage_monthly_month_idx" ON "ai_usage_monthly" USING btree ("month");