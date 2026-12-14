import type { AppDb } from "@/db/client";
import { orgAuditLog } from "@/db/schema";
import { createId } from "@/lib/ids";

export const ORG_AUDIT_ACTIONS = [
  "org_created",
  "org_deleted",
  "org_plan_changed",
  "invite_sent",
  "invite_accepted",
  "invite_revoked",
  "member_role_changed",
  "member_removed",
  "member_left",
  "member_ai_cap_changed",
  "org_seats_changed",
] as const;

export type OrgAuditAction = (typeof ORG_AUDIT_ACTIONS)[number];

export type OrgAuditInput = {
  orgId: string | null;
  actorUserId: string;
  actorEmail: string;
  action: OrgAuditAction;
  target?: string | null;
  metadata?: Record<string, unknown> | null;
};

export function buildOrgAuditValues(input: OrgAuditInput) {
  return {
    id: createId("orgaudit"),
    orgId: input.orgId,
    actorUserId: input.actorUserId,
    actorEmail: input.actorEmail,
    action: input.action,
    target: input.target ?? null,
    metadata: input.metadata ? JSON.stringify(input.metadata) : null,
  };
}

export async function writeOrgAuditLog(
  db: AppDb,
  input: OrgAuditInput,
): Promise<{ id: string }> {
  const values = buildOrgAuditValues(input);
  await db.insert(orgAuditLog).values(values);
  return { id: values.id };
}
