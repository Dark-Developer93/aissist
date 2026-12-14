import { and, count, desc, eq, gt, isNull } from "drizzle-orm";

import type { AppDb } from "@/db/client";
import {
  labels,
  orgAuditLog,
  orgInvites,
  orgMembers,
  orgs,
  projects,
  subTodos,
  todos,
  user,
} from "@/db/schema";
import type { UserPlanId } from "@/lib/ai/plans";
import { isUserPlan } from "@/lib/ai/plans";
import {
  AccessDeniedError,
  canManageMembers,
  requireAccess,
  requireOrgManager,
  requireOrgOwner,
  type AccessContext,
  type OrgRole,
  isOrgRole,
} from "@/lib/data/access";
import { createId } from "@/lib/ids";

import { writeOrgAuditLog } from "./audit";
import { slugifyOrgName } from "./slug";
import { createInviteToken, hashInviteToken, inviteExpiresAt } from "./tokens";

/** Seats a new org starts with while there are no paid plans. */
export const DEFAULT_ORG_SEATS = 5;

export type OrgDto = {
  id: string;
  name: string;
  slug: string;
  plan: UserPlanId;
  seats: number;
  aiCap: number | null;
  role: OrgRole;
  memberCount: number;
  createdAt: string;
};

export type OrgMemberDto = {
  id: string;
  userId: string;
  name: string;
  email: string;
  role: OrgRole;
  aiCap: number | null;
  createdAt: string;
};

export type OrgInviteDto = {
  id: string;
  email: string;
  role: OrgRole;
  expiresAt: string;
  createdAt: string;
  acceptedAt: string | null;
};

async function uniqueSlug(db: AppDb, base: string): Promise<string> {
  const [exact] = await db
    .select({ id: orgs.id })
    .from(orgs)
    .where(eq(orgs.slug, base))
    .limit(1);
  if (!exact) return base;
  return `${base}-${createId().slice(0, 8)}`;
}

export async function listOrgsForUser(
  db: AppDb,
  userId: string,
): Promise<OrgDto[]> {
  const rows = await db
    .select({
      id: orgs.id,
      name: orgs.name,
      slug: orgs.slug,
      plan: orgs.plan,
      seats: orgs.seats,
      aiCap: orgs.aiCap,
      role: orgMembers.role,
      createdAt: orgs.createdAt,
    })
    .from(orgMembers)
    .innerJoin(orgs, eq(orgs.id, orgMembers.orgId))
    .where(eq(orgMembers.userId, userId))
    .orderBy(orgs.name);

  const counts = await Promise.all(
    rows.map(async (row) => {
      const [memberCountRow] = await db
        .select({ value: count() })
        .from(orgMembers)
        .where(eq(orgMembers.orgId, row.id));
      return memberCountRow?.value ?? 0;
    }),
  );

  return rows.map((row, index) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    plan: (isUserPlan(row.plan) ? row.plan : "team") as UserPlanId,
    seats: row.seats,
    aiCap: row.aiCap,
    role: row.role,
    memberCount: counts[index] ?? 0,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function createOrg(
  db: AppDb,
  actor: { id: string; email: string },
  name: string,
): Promise<OrgDto> {
  const trimmed = name.trim();
  if (!trimmed) {
    throw new AccessDeniedError("Organization name is required", 400);
  }
  const slug = await uniqueSlug(db, slugifyOrgName(trimmed));
  const orgId = createId("org");
  const membershipId = createId("orgmem");
  const now = new Date();

  await db.transaction(async (tx) => {
    await tx.insert(orgs).values({
      id: orgId,
      name: trimmed,
      slug,
      plan: "team",
      seats: DEFAULT_ORG_SEATS,
      aiCap: null,
      createdAt: now,
      updatedAt: now,
    });
    await tx.insert(orgMembers).values({
      id: membershipId,
      orgId,
      userId: actor.id,
      role: "owner",
      aiCap: null,
      createdAt: now,
      updatedAt: now,
    });
  });

  await writeOrgAuditLog(db, {
    orgId,
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: "org_created",
    target: trimmed,
    metadata: { slug },
  });

  return {
    id: orgId,
    name: trimmed,
    slug,
    plan: "team",
    seats: DEFAULT_ORG_SEATS,
    aiCap: null,
    role: "owner",
    memberCount: 1,
    createdAt: now.toISOString(),
  };
}

export async function getOrgForMember(
  db: AppDb,
  userId: string,
  orgId: string,
): Promise<OrgDto | null> {
  const orgsList = await listOrgsForUser(db, userId);
  return orgsList.find((o) => o.id === orgId) ?? null;
}

export async function listOrgMembers(
  db: AppDb,
  access: AccessContext,
): Promise<OrgMemberDto[]> {
  if (!access.orgId) return [];
  const rows = await db
    .select({
      id: orgMembers.id,
      userId: orgMembers.userId,
      role: orgMembers.role,
      aiCap: orgMembers.aiCap,
      createdAt: orgMembers.createdAt,
      name: user.name,
      email: user.email,
    })
    .from(orgMembers)
    .innerJoin(user, eq(user.id, orgMembers.userId))
    .where(eq(orgMembers.orgId, access.orgId))
    .orderBy(orgMembers.createdAt);

  return rows.map((row) => ({
    id: row.id,
    userId: row.userId,
    name: row.name,
    email: row.email,
    role: row.role,
    aiCap: row.aiCap,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function listPendingInvites(
  db: AppDb,
  access: AccessContext,
): Promise<OrgInviteDto[]> {
  if (!access.orgId) return [];
  const rows = await db
    .select()
    .from(orgInvites)
    .where(
      and(eq(orgInvites.orgId, access.orgId), isNull(orgInvites.acceptedAt)),
    )
    .orderBy(desc(orgInvites.createdAt));

  return rows.map((row) => ({
    id: row.id,
    email: row.email,
    role: row.role,
    expiresAt: row.expiresAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    acceptedAt: row.acceptedAt?.toISOString() ?? null,
  }));
}

/** Message shown when every seat is taken. */
export function seatsFullMessage(seats: number): string {
  return seats === 1
    ? "This organization's only seat is used. Ask for more seats to invite someone."
    : `All ${seats} seats are used. Remove a member or ask for more seats.`;
}

/**
 * Seats in use: members plus invites still waiting to be accepted
 * (an open invite holds a seat so the org can't be over-invited).
 */
export async function countSeatsInUse(
  db: AppDb,
  orgId: string,
  options: { includePendingInvites: boolean },
): Promise<number> {
  const [members] = await db
    .select({ value: count() })
    .from(orgMembers)
    .where(eq(orgMembers.orgId, orgId));
  let used = Number(members?.value ?? 0);
  if (options.includePendingInvites) {
    const [pending] = await db
      .select({ value: count() })
      .from(orgInvites)
      .where(
        and(
          eq(orgInvites.orgId, orgId),
          isNull(orgInvites.acceptedAt),
          gt(orgInvites.expiresAt, new Date()),
        ),
      );
    used += Number(pending?.value ?? 0);
  }
  return used;
}

export async function createInvite(
  db: AppDb,
  actor: { id: string; email: string },
  orgId: string,
  email: string,
  role: OrgRole = "member",
): Promise<{ inviteId: string; token: string; expiresAt: Date }> {
  const access = await requireOrgManager(db, actor.id, orgId);
  if (role === "owner") {
    throw new AccessDeniedError("Cannot invite someone as owner", 400);
  }
  if (!isOrgRole(role)) {
    throw new AccessDeniedError("Invalid role", 400);
  }

  const normalized = email.trim().toLowerCase();
  if (!normalized.includes("@")) {
    throw new AccessDeniedError("Valid email is required", 400);
  }

  const [existingUser] = await db
    .select({ id: user.id })
    .from(user)
    .where(eq(user.email, normalized))
    .limit(1);
  if (existingUser) {
    const [membership] = await db
      .select({ id: orgMembers.id })
      .from(orgMembers)
      .where(
        and(
          eq(orgMembers.orgId, orgId),
          eq(orgMembers.userId, existingUser.id),
        ),
      )
      .limit(1);
    if (membership) {
      throw new AccessDeniedError("User is already a member", 409);
    }
  }

  const seats = access.orgSeats ?? DEFAULT_ORG_SEATS;
  const used = await countSeatsInUse(db, orgId, {
    includePendingInvites: true,
  });
  if (used >= seats) {
    throw new AccessDeniedError(seatsFullMessage(seats), 409);
  }

  const token = createInviteToken();
  const tokenHash = hashInviteToken(token);
  const expiresAt = inviteExpiresAt();
  const inviteId = createId("orginv");

  await db.insert(orgInvites).values({
    id: inviteId,
    orgId,
    email: normalized,
    role,
    tokenHash,
    invitedBy: actor.id,
    expiresAt,
  });

  await writeOrgAuditLog(db, {
    orgId,
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: "invite_sent",
    target: normalized,
    metadata: { role, inviteId, orgName: access.orgName },
  });

  return { inviteId, token, expiresAt };
}

export async function revokeInvite(
  db: AppDb,
  actor: { id: string; email: string },
  orgId: string,
  inviteId: string,
): Promise<void> {
  await requireOrgManager(db, actor.id, orgId);
  const [invite] = await db
    .select()
    .from(orgInvites)
    .where(and(eq(orgInvites.id, inviteId), eq(orgInvites.orgId, orgId)))
    .limit(1);
  if (!invite || invite.acceptedAt) {
    throw new AccessDeniedError("Invite not found", 404);
  }
  await db.delete(orgInvites).where(eq(orgInvites.id, inviteId));
  await writeOrgAuditLog(db, {
    orgId,
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: "invite_revoked",
    target: invite.email,
    metadata: { inviteId },
  });
}

export async function getInviteByToken(db: AppDb, token: string) {
  const tokenHash = hashInviteToken(token);
  const [invite] = await db
    .select({
      id: orgInvites.id,
      orgId: orgInvites.orgId,
      email: orgInvites.email,
      role: orgInvites.role,
      expiresAt: orgInvites.expiresAt,
      acceptedAt: orgInvites.acceptedAt,
      orgName: orgs.name,
      orgSlug: orgs.slug,
    })
    .from(orgInvites)
    .innerJoin(orgs, eq(orgs.id, orgInvites.orgId))
    .where(eq(orgInvites.tokenHash, tokenHash))
    .limit(1);
  return invite ?? null;
}

export async function acceptInvite(
  db: AppDb,
  actor: { id: string; email: string },
  token: string,
): Promise<{ orgId: string; orgName: string }> {
  const invite = await getInviteByToken(db, token);
  if (!invite) {
    throw new AccessDeniedError("Invite not found", 404);
  }
  if (invite.acceptedAt) {
    throw new AccessDeniedError("Invite already accepted", 409);
  }
  if (invite.expiresAt.getTime() < Date.now()) {
    throw new AccessDeniedError("Invite has expired", 410);
  }
  if (actor.email.trim().toLowerCase() !== invite.email.toLowerCase()) {
    throw new AccessDeniedError(
      "Sign in with the invited email address to accept",
      403,
    );
  }

  const [existing] = await db
    .select({ id: orgMembers.id })
    .from(orgMembers)
    .where(
      and(eq(orgMembers.orgId, invite.orgId), eq(orgMembers.userId, actor.id)),
    )
    .limit(1);

  if (!existing) {
    // The invite held a seat, but an admin may have lowered the count since.
    const [org] = await db
      .select({ seats: orgs.seats })
      .from(orgs)
      .where(eq(orgs.id, invite.orgId))
      .limit(1);
    const seats = org?.seats ?? DEFAULT_ORG_SEATS;
    const members = await countSeatsInUse(db, invite.orgId, {
      includePendingInvites: false,
    });
    if (members >= seats) {
      throw new AccessDeniedError(seatsFullMessage(seats), 409);
    }
  }

  await db.transaction(async (tx) => {
    // Claim the invite first; only one accept can win it.
    const claimed = await tx
      .update(orgInvites)
      .set({ acceptedAt: new Date() })
      .where(and(eq(orgInvites.id, invite.id), isNull(orgInvites.acceptedAt)))
      .returning({ id: orgInvites.id });
    if (claimed.length === 0) {
      throw new AccessDeniedError("Invite already accepted", 409);
    }
    if (!existing) {
      await tx.insert(orgMembers).values({
        id: createId("orgmem"),
        orgId: invite.orgId,
        userId: actor.id,
        role: invite.role === "owner" ? "member" : invite.role,
        aiCap: null,
      });
    }
  });

  await writeOrgAuditLog(db, {
    orgId: invite.orgId,
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: "invite_accepted",
    target: actor.email,
    metadata: { inviteId: invite.id, role: invite.role },
  });

  return { orgId: invite.orgId, orgName: invite.orgName };
}

export async function changeMemberRole(
  db: AppDb,
  actor: { id: string; email: string },
  orgId: string,
  targetUserId: string,
  role: OrgRole,
): Promise<void> {
  const access = await requireOrgManager(db, actor.id, orgId);
  if (role === "owner" && access.role !== "owner") {
    throw new AccessDeniedError("Only the owner can transfer ownership", 403);
  }
  if (!isOrgRole(role)) {
    throw new AccessDeniedError("Invalid role", 400);
  }

  const [target] = await db
    .select()
    .from(orgMembers)
    .where(
      and(eq(orgMembers.orgId, orgId), eq(orgMembers.userId, targetUserId)),
    )
    .limit(1);
  if (!target) {
    throw new AccessDeniedError("Member not found", 404);
  }
  if (target.role === "owner" && role !== "owner") {
    throw new AccessDeniedError(
      "Transfer ownership by promoting another member to owner first",
      400,
    );
  }

  await db
    .update(orgMembers)
    .set({ role, updatedAt: new Date() })
    .where(eq(orgMembers.id, target.id));

  if (
    role === "owner" &&
    access.role === "owner" &&
    targetUserId !== actor.id
  ) {
    await db
      .update(orgMembers)
      .set({ role: "admin", updatedAt: new Date() })
      .where(and(eq(orgMembers.orgId, orgId), eq(orgMembers.userId, actor.id)));
  }

  await writeOrgAuditLog(db, {
    orgId,
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: "member_role_changed",
    target: targetUserId,
    metadata: { from: target.role, to: role },
  });
}

export async function removeMember(
  db: AppDb,
  actor: { id: string; email: string },
  orgId: string,
  targetUserId: string,
): Promise<void> {
  const access = await requireOrgManager(db, actor.id, orgId);
  const [target] = await db
    .select()
    .from(orgMembers)
    .where(
      and(eq(orgMembers.orgId, orgId), eq(orgMembers.userId, targetUserId)),
    )
    .limit(1);
  if (!target) {
    throw new AccessDeniedError("Member not found", 404);
  }
  if (target.role === "owner") {
    throw new AccessDeniedError("Cannot remove the organization owner", 400);
  }
  if (targetUserId === actor.id) {
    throw new AccessDeniedError("Use leave organization instead", 400);
  }

  await db.delete(orgMembers).where(eq(orgMembers.id, target.id));
  await writeOrgAuditLog(db, {
    orgId,
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: "member_removed",
    target: targetUserId,
    metadata: { role: target.role, removedByRole: access.role },
  });
}

export async function leaveOrg(
  db: AppDb,
  actor: { id: string; email: string },
  orgId: string,
): Promise<void> {
  const access = await requireAccess(db, actor.id, orgId);
  if (access.role === "owner") {
    throw new AccessDeniedError(
      "Owners must transfer ownership or delete the organization",
      400,
    );
  }
  await db
    .delete(orgMembers)
    .where(and(eq(orgMembers.orgId, orgId), eq(orgMembers.userId, actor.id)));
  await writeOrgAuditLog(db, {
    orgId,
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: "member_left",
    target: actor.email,
  });
}

export async function setMemberAiCap(
  db: AppDb,
  actor: { id: string; email: string },
  orgId: string,
  targetUserId: string,
  aiCap: number | null,
): Promise<void> {
  await requireOrgManager(db, actor.id, orgId);
  if (aiCap !== null && (!Number.isFinite(aiCap) || aiCap < 0)) {
    throw new AccessDeniedError("Invalid AI cap", 400);
  }
  const [target] = await db
    .select()
    .from(orgMembers)
    .where(
      and(eq(orgMembers.orgId, orgId), eq(orgMembers.userId, targetUserId)),
    )
    .limit(1);
  if (!target) {
    throw new AccessDeniedError("Member not found", 404);
  }
  await db
    .update(orgMembers)
    .set({ aiCap, updatedAt: new Date() })
    .where(eq(orgMembers.id, target.id));
  await writeOrgAuditLog(db, {
    orgId,
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: "member_ai_cap_changed",
    target: targetUserId,
    metadata: { aiCap },
  });
}

export async function setOrgPlan(
  db: AppDb,
  actor: { id: string; email: string },
  orgId: string,
  plan: UserPlanId,
  seats?: number,
): Promise<void> {
  // App-admin path — caller must already be an app admin.
  if (!isUserPlan(plan)) {
    throw new AccessDeniedError("Invalid plan", 400);
  }
  const [existing] = await db
    .select()
    .from(orgs)
    .where(eq(orgs.id, orgId))
    .limit(1);
  if (!existing) {
    throw new AccessDeniedError("Organization not found", 404);
  }
  const nextSeats =
    seats !== undefined ? Math.max(1, Math.floor(seats)) : existing.seats;
  await db
    .update(orgs)
    .set({ plan, seats: nextSeats, updatedAt: new Date() })
    .where(eq(orgs.id, orgId));
  await writeOrgAuditLog(db, {
    orgId,
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: "org_plan_changed",
    target: orgId,
    metadata: { from: existing.plan, to: plan, seats: nextSeats },
  });
}

export async function deleteOrg(
  db: AppDb,
  actor: { id: string; email: string },
  orgId: string,
): Promise<void> {
  await requireOrgOwner(db, actor.id, orgId);
  const [existing] = await db
    .select({ name: orgs.name })
    .from(orgs)
    .where(eq(orgs.id, orgId))
    .limit(1);
  if (!existing) {
    throw new AccessDeniedError("Organization not found", 404);
  }

  // Delete scoped data first (FK cascade covers most, but todos may restrict projects).
  await db.transaction(async (tx) => {
    await tx.delete(subTodos).where(eq(subTodos.orgId, orgId));
    await tx.delete(todos).where(eq(todos.orgId, orgId));
    await tx.delete(projects).where(eq(projects.orgId, orgId));
    await tx.delete(labels).where(eq(labels.orgId, orgId));
    await tx.delete(orgInvites).where(eq(orgInvites.orgId, orgId));
    await tx.delete(orgMembers).where(eq(orgMembers.orgId, orgId));
    await tx.delete(orgs).where(eq(orgs.id, orgId));
  });

  await writeOrgAuditLog(db, {
    orgId: null,
    actorUserId: actor.id,
    actorEmail: actor.email,
    action: "org_deleted",
    target: existing.name,
    metadata: { orgId },
  });
}

export async function listOrgAudit(
  db: AppDb,
  access: AccessContext,
  limit = 50,
) {
  if (!access.orgId || !access.role || !canManageMembers(access.role)) {
    throw new AccessDeniedError(
      "Only owners and admins can view the audit log",
    );
  }
  return db
    .select()
    .from(orgAuditLog)
    .where(eq(orgAuditLog.orgId, access.orgId))
    .orderBy(desc(orgAuditLog.createdAt))
    .limit(Math.min(100, Math.max(1, limit)));
}
