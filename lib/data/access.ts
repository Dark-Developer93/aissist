import { and, eq, isNull, or, type SQL } from "drizzle-orm";

import type { AppDb } from "@/db/client";
import {
  labels,
  orgMembers,
  orgs,
  projects,
  subTodos,
  todos,
  type orgRoleEnum,
} from "@/db/schema";

export type OrgRole = (typeof orgRoleEnum.enumValues)[number];

export const ORG_ROLES = ["owner", "admin", "member"] as const;

export function isOrgRole(value: unknown): value is OrgRole {
  return (ORG_ROLES as readonly string[]).includes(value as string);
}

export function canManageMembers(role: OrgRole): boolean {
  return role === "owner" || role === "admin";
}

export function canDeleteOrg(role: OrgRole): boolean {
  return role === "owner";
}

/**
 * Resolved workspace for a Neon request. Personal = private to `userId`;
 * org = shared with every member of `orgId`.
 */
export type AccessContext = {
  userId: string;
  orgId: string | null;
  role: OrgRole | null;
  orgName: string | null;
  orgPlan: string | null;
  orgSeats: number | null;
  orgAiCap: number | null;
  memberAiCap: number | null;
};

export class AccessDeniedError extends Error {
  readonly status: number;

  constructor(message = "Forbidden", status = 403) {
    super(message);
    this.name = "AccessDeniedError";
    this.status = status;
  }
}

export async function getOrgMembership(
  db: AppDb,
  orgId: string,
  userId: string,
) {
  const [row] = await db
    .select({
      membershipId: orgMembers.id,
      role: orgMembers.role,
      memberAiCap: orgMembers.aiCap,
      orgName: orgs.name,
      orgPlan: orgs.plan,
      orgSeats: orgs.seats,
      orgAiCap: orgs.aiCap,
    })
    .from(orgMembers)
    .innerJoin(orgs, eq(orgs.id, orgMembers.orgId))
    .where(and(eq(orgMembers.orgId, orgId), eq(orgMembers.userId, userId)))
    .limit(1);
  return row ?? null;
}

/**
 * Single access gate for Neon data/AI mutations and queries.
 * Pass `orgId` null/undefined for the personal workspace.
 */
export async function requireAccess(
  db: AppDb,
  userId: string,
  orgId?: string | null,
): Promise<AccessContext> {
  if (!orgId) {
    return {
      userId,
      orgId: null,
      role: null,
      orgName: null,
      orgPlan: null,
      orgSeats: null,
      orgAiCap: null,
      memberAiCap: null,
    };
  }

  const membership = await getOrgMembership(db, orgId, userId);
  if (!membership) {
    throw new AccessDeniedError("You are not a member of this organization");
  }

  return {
    userId,
    orgId,
    role: membership.role,
    orgName: membership.orgName,
    orgPlan: membership.orgPlan,
    orgSeats: membership.orgSeats,
    orgAiCap: membership.orgAiCap,
    memberAiCap: membership.memberAiCap,
  };
}

/** Require owner or admin for member/invite management. */
export async function requireOrgManager(
  db: AppDb,
  userId: string,
  orgId: string,
): Promise<AccessContext> {
  const access = await requireAccess(db, userId, orgId);
  if (!access.role || !canManageMembers(access.role)) {
    throw new AccessDeniedError("Only owners and admins can manage members");
  }
  return access;
}

/** Require org owner for destructive org actions. */
export async function requireOrgOwner(
  db: AppDb,
  userId: string,
  orgId: string,
): Promise<AccessContext> {
  const access = await requireAccess(db, userId, orgId);
  if (!access.role || !canDeleteOrg(access.role)) {
    throw new AccessDeniedError("Only the owner can delete this organization");
  }
  return access;
}

/** SQL fragment: personal rows for this user (org_id IS NULL). */
export function personalTodoFilter(userId: string): SQL {
  return and(isNull(todos.orgId), eq(todos.userId, userId))!;
}

export function orgTodoFilter(orgId: string): SQL {
  return eq(todos.orgId, orgId);
}

export function workspaceTodoFilter(access: AccessContext): SQL {
  return access.orgId
    ? orgTodoFilter(access.orgId)
    : personalTodoFilter(access.userId);
}

export function personalSubTodoFilter(userId: string): SQL {
  return and(isNull(subTodos.orgId), eq(subTodos.userId, userId))!;
}

export function orgSubTodoFilter(orgId: string): SQL {
  return eq(subTodos.orgId, orgId);
}

export function workspaceSubTodoFilter(access: AccessContext): SQL {
  return access.orgId
    ? orgSubTodoFilter(access.orgId)
    : personalSubTodoFilter(access.userId);
}

/**
 * Projects/labels readable in a workspace: system rows always, plus
 * personal user rows or org-scoped rows.
 */
export function workspaceProjectFilter(access: AccessContext): SQL {
  if (access.orgId) {
    return or(
      eq(projects.type, "system"),
      and(eq(projects.type, "user"), eq(projects.orgId, access.orgId)),
    )!;
  }
  return or(
    eq(projects.type, "system"),
    and(
      eq(projects.type, "user"),
      isNull(projects.orgId),
      eq(projects.userId, access.userId),
    ),
  )!;
}

export function workspaceLabelFilter(access: AccessContext): SQL {
  if (access.orgId) {
    return or(
      eq(labels.type, "system"),
      and(eq(labels.type, "user"), eq(labels.orgId, access.orgId)),
    )!;
  }
  return or(
    eq(labels.type, "system"),
    and(
      eq(labels.type, "user"),
      isNull(labels.orgId),
      eq(labels.userId, access.userId),
    ),
  )!;
}

/**
 * Whether a loaded row is visible under `access`.
 * Personal rows stay private; org rows require matching org membership.
 */
export function canReadScopedRow(
  row: { userId: string | null; orgId?: string | null; type?: string } | null,
  access: AccessContext,
): boolean {
  if (!row) return false;
  if (row.type === "system") return true;
  if (row.orgId) {
    return access.orgId === row.orgId;
  }
  // Personal row — only the owner, and only when not in an org workspace.
  if (access.orgId) return false;
  return row.userId === access.userId;
}

export function canWriteScopedRow(
  row: { userId: string | null; orgId?: string | null; type?: string } | null,
  access: AccessContext,
): boolean {
  if (!row) return false;
  if (row.type === "system") return false;
  if (row.orgId) {
    return access.orgId === row.orgId;
  }
  if (access.orgId) return false;
  return row.userId === access.userId;
}
