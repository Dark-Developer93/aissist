import {
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

import { user, userPlanEnum } from "./auth";

/** Org membership roles — owner deletes the org; owner/admin manage members. */
export const orgRoleEnum = pgEnum("org_role", ["owner", "admin", "member"]);

/**
 * Organizations (teams). Plan is Team/Business once an app admin assigns it;
 * payments are deferred so seats are configured, not billed.
 */
export const orgs = pgTable(
  "orgs",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    /** Usually team/business; free/pro allowed for admin flexibility. */
    plan: userPlanEnum("plan").notNull().default("team"),
    /** Purchased/configured seat count — pool = creditsPerSeat × seats. */
    seats: integer("seats").notNull().default(1),
    /**
     * Default per-member monthly AI credit cap within the org pool.
     * Null = no per-member cap (pool only).
     */
    aiCap: integer("ai_cap"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("orgs_slug_uidx").on(table.slug),
    index("orgs_plan_idx").on(table.plan),
  ],
);

export const orgMembers = pgTable(
  "org_members",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id")
      .notNull()
      .references(() => orgs.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: orgRoleEnum("role").notNull().default("member"),
    /**
     * Optional override of `orgs.aiCap` for this member.
     * Null = inherit org default (or no cap if org.aiCap is null).
     */
    aiCap: integer("ai_cap"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("org_members_org_user_uidx").on(table.orgId, table.userId),
    index("org_members_user_id_idx").on(table.userId),
    index("org_members_org_id_idx").on(table.orgId),
  ],
);

/**
 * Email invites with a hashed one-time token (7-day expiry).
 * `acceptedAt` set when the invite is consumed.
 */
export const orgInvites = pgTable(
  "org_invites",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id")
      .notNull()
      .references(() => orgs.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    role: orgRoleEnum("role").notNull().default("member"),
    tokenHash: text("token_hash").notNull(),
    invitedBy: text("invited_by").references(() => user.id, {
      onDelete: "set null",
    }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("org_invites_token_hash_uidx").on(table.tokenHash),
    index("org_invites_org_id_idx").on(table.orgId),
    index("org_invites_email_idx").on(table.email),
  ],
);

/**
 * Org-scoped audit trail (invites, role changes, removals, deletes, plan).
 * Separate from `admin_audit_log` (app-admin actions).
 */
export const orgAuditLog = pgTable(
  "org_audit_log",
  {
    id: text("id").primaryKey(),
    orgId: text("org_id").references(() => orgs.id, { onDelete: "set null" }),
    actorUserId: text("actor_user_id").references(() => user.id, {
      onDelete: "set null",
    }),
    actorEmail: text("actor_email").notNull(),
    action: text("action").notNull(),
    /** Human-readable target (email, user id, org name, etc.). */
    target: text("target"),
    metadata: text("metadata"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("org_audit_log_org_id_idx").on(table.orgId),
    index("org_audit_log_created_at_idx").on(table.createdAt),
    index("org_audit_log_action_idx").on(table.action),
  ],
);
