import { count, desc, eq, ilike, or } from "drizzle-orm";

import type { AppDb } from "@/db/client";
import { adminAuditLog, session, user } from "@/db/schema";
import { writeAuditLog } from "@/lib/admin/audit";
import {
  AdminGuardError,
  assertCanDemoteAdmin,
  assertCanRemoveAdminAccess,
  isAdminRole,
  parseAppRole,
  type AppRole,
} from "@/lib/admin/roles";
import { formatUsdFromMicro } from "@/lib/admin/stats";
import {
  aiCostMicroUsdSubquery,
  aiRequestCountSubquery,
  lastActiveAtSubquery,
  taskCountSubquery,
} from "@/lib/admin/user-aggregates";
import type { UserPlanId } from "@/lib/ai/plans";

export async function countAdmins(db: AppDb): Promise<number> {
  const [row] = await db
    .select({ value: count() })
    .from(user)
    .where(eq(user.role, "admin"));
  return row?.value ?? 0;
}

export async function listAdminUsers(
  db: AppDb,
  options: { q?: string; limit?: number; offset?: number } = {},
) {
  const take = Math.min(Math.max(1, Math.floor(options.limit ?? 50)), 100);
  const offset = Math.max(0, Math.floor(options.offset ?? 0));
  const q = options.q?.trim();

  const where = q
    ? or(ilike(user.email, `%${q}%`), ilike(user.name, `%${q}%`))
    : undefined;

  const rows = await db
    .select({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      emailVerified: user.emailVerified,
      banned: user.banned,
      banReason: user.banReason,
      banExpires: user.banExpires,
      createdAt: user.createdAt,
      plan: user.plan,
      taskCount: taskCountSubquery(),
      aiRequestCount: aiRequestCountSubquery(),
      aiCostMicroUsd: aiCostMicroUsdSubquery(),
      lastActiveAt: lastActiveAtSubquery(),
    })
    .from(user)
    .where(where)
    .orderBy(desc(user.createdAt))
    .limit(take)
    .offset(offset);

  const [totalRow] = await db
    .select({ value: count() })
    .from(user)
    .where(where);

  return {
    users: rows.map((row) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
      emailVerified: row.emailVerified,
      banned: Boolean(row.banned),
      banReason: row.banReason,
      banExpires: row.banExpires?.toISOString() ?? null,
      createdAt: row.createdAt.toISOString(),
      plan: row.plan,
      taskCount: Number(row.taskCount),
      aiRequestCount: Number(row.aiRequestCount),
      aiCostMicroUsd: Number(row.aiCostMicroUsd),
      aiCostUsd: formatUsdFromMicro(Number(row.aiCostMicroUsd)),
      lastActiveAt: (() => {
        if (row.lastActiveAt instanceof Date) {
          return row.lastActiveAt.toISOString();
        }
        if (row.lastActiveAt) {
          return new Date(row.lastActiveAt).toISOString();
        }
        return null;
      })(),
    })),
    total: totalRow?.value ?? 0,
    limit: take,
    offset,
  };
}

export async function getAdminUserDetail(db: AppDb, userId: string) {
  const [row] = await db
    .select()
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);
  if (!row) return null;
  const { users } = await listAdminUsers(db, { q: row.email, limit: 5 });
  return users.find((entry) => entry.id === userId) ?? null;
}

/**
 * Admin override for a user's SaaS plan. Payments are deferred — this is
 * the only way to assign pro/team/business today (free remains the default
 * on sign-up).
 */
export async function setUserPlan(
  db: AppDb,
  options: {
    actorUserId: string;
    actorEmail: string;
    targetUserId: string;
    plan: UserPlanId;
  },
) {
  const [target] = await db
    .select()
    .from(user)
    .where(eq(user.id, options.targetUserId))
    .limit(1);
  if (!target) {
    throw new AdminGuardError("not_found", "User not found");
  }

  await db
    .update(user)
    .set({ plan: options.plan, updatedAt: new Date() })
    .where(eq(user.id, target.id));

  await writeAuditLog(db, {
    actorUserId: options.actorUserId,
    actorEmail: options.actorEmail,
    action: "set_plan",
    targetUserId: target.id,
    targetEmail: target.email,
    metadata: { from: target.plan, to: options.plan },
  });

  return { id: target.id, plan: options.plan };
}

export async function setUserRole(
  db: AppDb,
  options: {
    actorUserId: string;
    actorEmail: string;
    targetUserId: string;
    role: AppRole;
  },
) {
  const [target] = await db
    .select()
    .from(user)
    .where(eq(user.id, options.targetUserId))
    .limit(1);
  if (!target) {
    throw new AdminGuardError("not_found", "User not found");
  }

  const nextRole = parseAppRole(options.role);
  if (!nextRole) {
    throw new AdminGuardError("invalid_role", "Role must be user or admin");
  }

  if (nextRole === "user" && isAdminRole(target.role)) {
    assertCanDemoteAdmin({
      actorUserId: options.actorUserId,
      targetUserId: target.id,
      targetIsAdmin: true,
      adminCount: await countAdmins(db),
    });
  }

  await db
    .update(user)
    .set({ role: nextRole, updatedAt: new Date() })
    .where(eq(user.id, target.id));

  await writeAuditLog(db, {
    actorUserId: options.actorUserId,
    actorEmail: options.actorEmail,
    action: "set_role",
    targetUserId: target.id,
    targetEmail: target.email,
    metadata: { from: target.role, to: nextRole },
  });

  return { id: target.id, role: nextRole };
}

export async function banUser(
  db: AppDb,
  options: {
    actorUserId: string;
    actorEmail: string;
    targetUserId: string;
    reason: string;
    expiresAt?: Date | null;
  },
) {
  const [target] = await db
    .select()
    .from(user)
    .where(eq(user.id, options.targetUserId))
    .limit(1);
  if (!target) {
    throw new AdminGuardError("not_found", "User not found");
  }

  assertCanRemoveAdminAccess({
    actorUserId: options.actorUserId,
    targetUserId: target.id,
    targetIsAdmin: isAdminRole(target.role),
    adminCount: await countAdmins(db),
    action: "ban",
  });

  const reason = options.reason.trim() || "Banned by admin";
  await db
    .update(user)
    .set({
      banned: true,
      banReason: reason,
      banExpires: options.expiresAt ?? null,
      updatedAt: new Date(),
    })
    .where(eq(user.id, target.id));

  await db.delete(session).where(eq(session.userId, target.id));

  await writeAuditLog(db, {
    actorUserId: options.actorUserId,
    actorEmail: options.actorEmail,
    action: "ban",
    targetUserId: target.id,
    targetEmail: target.email,
    metadata: {
      reason,
      expiresAt: options.expiresAt?.toISOString() ?? null,
    },
  });

  return { id: target.id, banned: true };
}

export async function unbanUser(
  db: AppDb,
  options: {
    actorUserId: string;
    actorEmail: string;
    targetUserId: string;
  },
) {
  const [target] = await db
    .select()
    .from(user)
    .where(eq(user.id, options.targetUserId))
    .limit(1);
  if (!target) {
    throw new AdminGuardError("not_found", "User not found");
  }

  await db
    .update(user)
    .set({
      banned: false,
      banReason: null,
      banExpires: null,
      updatedAt: new Date(),
    })
    .where(eq(user.id, target.id));

  await writeAuditLog(db, {
    actorUserId: options.actorUserId,
    actorEmail: options.actorEmail,
    action: "unban",
    targetUserId: target.id,
    targetEmail: target.email,
  });

  return { id: target.id, banned: false };
}

/**
 * Marks a user's email as verified without the verification email (admin
 * override, e.g. when SMTP is down). Idempotent: an already-verified user
 * is left alone and nothing is written to the audit log.
 */
export async function verifyUserEmail(
  db: AppDb,
  options: {
    actorUserId: string;
    actorEmail: string;
    targetUserId: string;
  },
) {
  const [target] = await db
    .select()
    .from(user)
    .where(eq(user.id, options.targetUserId))
    .limit(1);
  if (!target) {
    throw new AdminGuardError("not_found", "User not found");
  }
  if (target.emailVerified) {
    return { id: target.id, emailVerified: true, changed: false };
  }

  await db
    .update(user)
    .set({ emailVerified: true, updatedAt: new Date() })
    .where(eq(user.id, target.id));

  await writeAuditLog(db, {
    actorUserId: options.actorUserId,
    actorEmail: options.actorEmail,
    action: "verify_email",
    targetUserId: target.id,
    targetEmail: target.email,
  });

  return { id: target.id, emailVerified: true, changed: true };
}

export async function revokeUserSessions(
  db: AppDb,
  options: {
    actorUserId: string;
    actorEmail: string;
    targetUserId: string;
  },
) {
  const [target] = await db
    .select()
    .from(user)
    .where(eq(user.id, options.targetUserId))
    .limit(1);
  if (!target) {
    throw new AdminGuardError("not_found", "User not found");
  }

  await db.delete(session).where(eq(session.userId, target.id));

  await writeAuditLog(db, {
    actorUserId: options.actorUserId,
    actorEmail: options.actorEmail,
    action: "revoke_sessions",
    targetUserId: target.id,
    targetEmail: target.email,
  });

  return { id: target.id, revoked: true };
}

export async function deleteUserAccount(
  db: AppDb,
  options: {
    actorUserId: string;
    actorEmail: string;
    targetUserId: string;
  },
) {
  const [target] = await db
    .select()
    .from(user)
    .where(eq(user.id, options.targetUserId))
    .limit(1);
  if (!target) {
    throw new AdminGuardError("not_found", "User not found");
  }

  assertCanRemoveAdminAccess({
    actorUserId: options.actorUserId,
    targetUserId: target.id,
    targetIsAdmin: isAdminRole(target.role),
    adminCount: await countAdmins(db),
    action: "delete",
  });

  await writeAuditLog(db, {
    actorUserId: options.actorUserId,
    actorEmail: options.actorEmail,
    action: "delete_user",
    targetUserId: target.id,
    targetEmail: target.email,
  });

  await db.delete(user).where(eq(user.id, target.id));

  return { id: target.id, deleted: true };
}

export async function listAuditLog(
  db: AppDb,
  options: { limit?: number; offset?: number } = {},
) {
  const take = Math.min(Math.max(1, Math.floor(options.limit ?? 50)), 200);
  const offset = Math.max(0, Math.floor(options.offset ?? 0));

  const rows = await db
    .select()
    .from(adminAuditLog)
    .orderBy(desc(adminAuditLog.createdAt))
    .limit(take)
    .offset(offset);

  const [totalRow] = await db.select({ value: count() }).from(adminAuditLog);

  return {
    entries: rows.map((row) => ({
      id: row.id,
      actorUserId: row.actorUserId,
      actorEmail: row.actorEmail,
      action: row.action,
      targetUserId: row.targetUserId,
      targetEmail: row.targetEmail,
      metadata: row.metadata ? (JSON.parse(row.metadata) as unknown) : null,
      createdAt: row.createdAt.toISOString(),
    })),
    total: totalRow?.value ?? 0,
    limit: take,
    offset,
  };
}
