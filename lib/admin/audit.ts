import type { AppDb } from "@/db/client";
import { adminAuditLog } from "@/db/schema";
import { createId } from "@/lib/ids";

export const ADMIN_AUDIT_ACTIONS = [
  "set_role",
  "set_plan",
  "ban",
  "unban",
  "revoke_sessions",
  "resend_verification",
  "verify_email",
  "delete_user",
] as const;

export type AdminAuditAction = (typeof ADMIN_AUDIT_ACTIONS)[number];

export type AuditEntryInput = {
  actorUserId: string;
  actorEmail: string;
  action: AdminAuditAction;
  targetUserId?: string | null;
  targetEmail?: string | null;
  metadata?: Record<string, unknown> | null;
};

/** Builds the row values written to admin_audit_log (pure; easy to test). */
export function buildAuditLogValues(input: AuditEntryInput) {
  return {
    id: createId("audit"),
    actorUserId: input.actorUserId,
    actorEmail: input.actorEmail,
    action: input.action,
    targetUserId: input.targetUserId ?? null,
    targetEmail: input.targetEmail ?? null,
    metadata: input.metadata ? JSON.stringify(input.metadata) : null,
  };
}

export async function writeAuditLog(
  db: AppDb,
  input: AuditEntryInput,
): Promise<{ id: string }> {
  const values = buildAuditLogValues(input);
  await db.insert(adminAuditLog).values(values);
  return { id: values.id };
}
