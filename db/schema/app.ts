import { sql } from "drizzle-orm";
import {
  boolean,
  doublePrecision,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  vector,
} from "drizzle-orm/pg-core";

import { user } from "./auth";
import { orgs } from "./orgs";

/** Port of Convex projects / labels / todos / AI tables to Postgres. */

export const ownerTypeEnum = pgEnum("owner_type", ["user", "system"]);

export const themeEnum = pgEnum("theme_preference", [
  "light",
  "dark",
  "system",
]);

export const landingPageEnum = pgEnum("landing_page", ["inbox", "today"]);

export const aiFeatureEnum = pgEnum("ai_feature", [
  "assistant",
  "ask",
  "capture",
  "search",
  "suggest_tasks",
  "suggest_subtasks",
  "embedding",
  "quick_add",
  "plan_day",
  "duplicates",
  "suggest_meta",
  "weekly_review",
]);

export const aiCallStatusEnum = pgEnum("ai_call_status", [
  "success",
  "rate_limited",
  "error",
]);

export const aiOperationEnum = pgEnum("ai_operation", ["generate", "embed"]);

export const projects = pgTable(
  "projects",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
    /** Null = personal workspace; set = shared org project. */
    orgId: text("org_id").references(() => orgs.id, { onDelete: "cascade" }),
    createdBy: text("created_by").references(() => user.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    type: ownerTypeEnum("type").notNull().default("user"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("projects_user_id_idx").on(table.userId),
    index("projects_org_id_idx").on(table.orgId),
  ],
);

export const labels = pgTable(
  "labels",
  {
    id: text("id").primaryKey(),
    userId: text("user_id").references(() => user.id, { onDelete: "cascade" }),
    orgId: text("org_id").references(() => orgs.id, { onDelete: "cascade" }),
    createdBy: text("created_by").references(() => user.id, {
      onDelete: "set null",
    }),
    name: text("name").notNull(),
    type: ownerTypeEnum("type").notNull().default("user"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("labels_user_id_idx").on(table.userId),
    index("labels_org_id_idx").on(table.orgId),
  ],
);

export const todos = pgTable(
  "todos",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    orgId: text("org_id").references(() => orgs.id, { onDelete: "cascade" }),
    createdBy: text("created_by").references(() => user.id, {
      onDelete: "set null",
    }),
    assigneeId: text("assignee_id").references(() => user.id, {
      onDelete: "set null",
    }),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "restrict" }),
    labelId: text("label_id")
      .notNull()
      .references(() => labels.id, { onDelete: "restrict" }),
    taskName: text("task_name").notNull(),
    description: text("description"),
    dueDate: timestamp("due_date", { withTimezone: true }).notNull(),
    priority: doublePrecision("priority").notNull().default(0),
    isCompleted: boolean("is_completed").notNull().default(false),
    /** gemini-embedding-001 at 1536 dims; cosine via pgvector. */
    embedding: vector("embedding", { dimensions: 1536 }),
    planOrder: integer("plan_order"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("todos_user_id_idx").on(table.userId),
    index("todos_org_id_idx").on(table.orgId),
    index("todos_assignee_id_idx").on(table.assigneeId),
    index("todos_project_id_idx").on(table.projectId),
    index("todos_due_date_idx").on(table.dueDate),
    index("todos_embedding_cosine_idx")
      .using("hnsw", table.embedding.op("vector_cosine_ops"))
      .where(sql`${table.embedding} is not null`),
  ],
);

export const subTodos = pgTable(
  "sub_todos",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    orgId: text("org_id").references(() => orgs.id, { onDelete: "cascade" }),
    createdBy: text("created_by").references(() => user.id, {
      onDelete: "set null",
    }),
    assigneeId: text("assignee_id").references(() => user.id, {
      onDelete: "set null",
    }),
    projectId: text("project_id")
      .notNull()
      .references(() => projects.id, { onDelete: "restrict" }),
    labelId: text("label_id")
      .notNull()
      .references(() => labels.id, { onDelete: "restrict" }),
    parentId: text("parent_id")
      .notNull()
      .references(() => todos.id, { onDelete: "cascade" }),
    taskName: text("task_name").notNull(),
    description: text("description"),
    dueDate: timestamp("due_date", { withTimezone: true }).notNull(),
    priority: doublePrecision("priority").notNull().default(0),
    isCompleted: boolean("is_completed").notNull().default(false),
    embedding: vector("embedding", { dimensions: 1536 }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("sub_todos_user_id_idx").on(table.userId),
    index("sub_todos_org_id_idx").on(table.orgId),
    index("sub_todos_assignee_id_idx").on(table.assigneeId),
    index("sub_todos_parent_id_idx").on(table.parentId),
    index("sub_todos_embedding_cosine_idx")
      .using("hnsw", table.embedding.op("vector_cosine_ops"))
      .where(sql`${table.embedding} is not null`),
  ],
);

export const userPreferences = pgTable(
  "user_preferences",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    theme: themeEnum("theme").notNull().default("system"),
    weekStartDay: integer("week_start_day").notNull().default(0),
    timeZone: text("time_zone").notNull().default("UTC"),
    defaultLandingPage: landingPageEnum("default_landing_page")
      .notNull()
      .default("inbox"),
    autoSuggestOnNewTasks: boolean("auto_suggest_on_new_tasks")
      .notNull()
      .default(true),
    duplicateDetection: boolean("duplicate_detection").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex("user_preferences_user_id_uidx").on(table.userId)],
);

export const aiCalls = pgTable(
  "ai_calls",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /**
     * When set, the call was made in an org workspace and draws from the
     * org credit pool (not the caller's personal monthly quota).
     */
    orgId: text("org_id").references(() => orgs.id, { onDelete: "set null" }),
    feature: aiFeatureEnum("feature").notNull(),
    operation: aiOperationEnum("operation").notNull(),
    model: text("model").notNull(),
    status: aiCallStatusEnum("status").notNull(),
    errorCode: text("error_code"),
    attempts: integer("attempts").notNull().default(1),
    fallbackUsed: boolean("fallback_used").notNull().default(false),
    latencyMs: integer("latency_ms").notNull(),
    inputTokens: integer("input_tokens"),
    cachedInputTokens: integer("cached_input_tokens"),
    outputTokens: integer("output_tokens"),
    /** Micro-USD (1 USD = 1e6). */
    costMicroUsd: integer("cost_micro_usd"),
    /** 1 credit = $0.001 of model cost, rounded up. */
    credits: integer("credits"),
    /**
     * Groups the Gemini calls made for one user request (e.g. the tool
     * rounds of one Ask AI question). Null = the call is its own request.
     */
    turnId: text("turn_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("ai_calls_user_id_idx").on(table.userId),
    index("ai_calls_org_id_idx").on(table.orgId),
    index("ai_calls_created_at_idx").on(table.createdAt),
    index("ai_calls_feature_idx").on(table.feature),
    index("ai_calls_model_idx").on(table.model),
  ],
);

export const modelPrices = pgTable(
  "model_prices",
  {
    id: text("id").primaryKey(),
    model: text("model").notNull(),
    effectiveFrom: timestamp("effective_from", {
      withTimezone: true,
    }).notNull(),
    effectiveTo: timestamp("effective_to", { withTimezone: true }),
    inputUsdPer1m: doublePrecision("input_usd_per_1m").notNull(),
    cachedInputUsdPer1m: doublePrecision("cached_input_usd_per_1m"),
    outputUsdPer1m: doublePrecision("output_usd_per_1m").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("model_prices_model_idx").on(table.model)],
);

export const aiUsageMonthly = pgTable(
  "ai_usage_monthly",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** UTC calendar month key, e.g. "2026-12". */
    month: text("month").notNull(),
    creditsUsed: integer("credits_used").notNull().default(0),
    costMicroUsd: integer("cost_micro_usd").notNull().default(0),
    callCount: integer("call_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("ai_usage_monthly_user_month_uidx").on(
      table.userId,
      table.month,
    ),
    // Admin dashboard aggregates "this month across every user".
    index("ai_usage_monthly_month_idx").on(table.month),
  ],
);
